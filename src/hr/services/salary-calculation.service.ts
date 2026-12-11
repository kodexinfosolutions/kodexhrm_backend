import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { HrSettingsConfig, HrSettingsService } from './hr-settings.service';
import { AttendanceCalculationService } from './attendance-calculation.service';
import { OvertimeCalculationService } from './overtime-calculation.service';
import { OvertimeStatus, OvertimeType, SalaryCalcStatus, SalaryPolicyType } from '@prisma/client';

export interface PureSalaryCalculationInput {
  staffId: string;
  employeeId: string;
  monthlyBasicSalary: number;
  monthlyGrossSalary: number;
  workingDaysPerMonth: number;
  regularShiftHours: number;
  isSpecial8hCapEmployee: boolean;
  specialSundayOtEnabled: boolean;
  settings: HrSettingsConfig;
  dailyRecords: Array<{
    date: string;
    status: string;
    actualWorkedHours: number;
    requiredHours: number;
    qualifyingDeviationMinutes: number;
    isSunday: boolean;
    isPaidHoliday: boolean;
    isPaidLeave: boolean;
    isUnpaidLeave: boolean;
    approvedRegularOtHours: number;
    approvedSundayOtHours?: number;
    approvedHolidayOtHours?: number;
    isFestivalAdjustedDay?: boolean;
  }>;
  otherDeductions?: number;
}

export interface PureSalaryCalculationOutput {
  staffId: string;
  employeeId: string;
  policyApplied: 'STANDARD' | 'SPECIAL_8H_CAP';
  perDaySalary: number;
  perHourSalary: number;
  totalRegularHours: number;
  regularSalary: number;
  totalQualifyingDeviationMinutes: number;
  graceBonusEligible: boolean;
  graceBonus: number;
  festivalAdjustmentHours: number;
  regularOvertimeHours: number;
  regularOvertimeAmount: number;
  sundayOvertimeHours: number;
  sundayOvertimeAmount: number;
  holidayOvertimeHours: number;
  holidaySalary: number;
  leaveDeductions: number;
  otherDeductions: number;
  totalSalary: number;
  totalDeductions: number;
  netPayableSalary: number;
  explanationBreakdown: Array<{
    component: string;
    formula: string;
    amount: number;
  }>;
}

@Injectable()
export class SalaryCalculationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly hrSettingsService: HrSettingsService,
    private readonly attendanceCalcService: AttendanceCalculationService,
    private readonly overtimeCalcService: OvertimeCalculationService,
  ) {}

  /**
   * Pure deterministic salary calculation engine.
   * All business rules (grace bonus, separate OT, Sunday 7h->8h, festival carry-forward,
   * paid holidays, and 4-employee 8h cap) are evaluated transparently here.
   */
  calculatePureMonthlySalary(input: PureSalaryCalculationInput): PureSalaryCalculationOutput {
    const workingDays = Math.max(1, input.workingDaysPerMonth || 26);
    const shiftHours = Math.max(1, input.regularShiftHours || 8);
    const baseSalary = input.monthlyGrossSalary > 0 ? input.monthlyGrossSalary : input.monthlyBasicSalary;

    const perDaySalary = Number((baseSalary / workingDays).toFixed(2));
    const perHourSalary = Number((perDaySalary / shiftHours).toFixed(2));

    let totalRegularHours = 0;
    let totalDeviationMinutes = 0;
    let festivalAdjustmentHours = 0;
    let regularOtHours = 0;
    let sundayOtPayableHours = 0;
    let holidayOtPayableHours = 0;
    let paidHolidayHours = 0;
    let unpaidLeaveDays = 0;

    for (const day of input.dailyRecords) {
      if (day.isUnpaidLeave || day.status === 'ABSENT') {
        unpaidLeaveDays += 1;
        continue;
      }

      if (day.isPaidHoliday) {
        if (input.settings.paidHolidayRegularPay) {
          paidHolidayHours += shiftHours;
          totalRegularHours += shiftHours;
        }
        if (!input.isSpecial8hCapEmployee && day.approvedHolidayOtHours && day.approvedHolidayOtHours > 0) {
          holidayOtPayableHours += Number(
            (day.approvedHolidayOtHours * input.settings.holidayOtMultiplier).toFixed(2),
          );
        }
        continue;
      }

      if (day.isPaidLeave) {
        totalRegularHours += shiftHours;
        continue;
      }

      if (day.isSunday) {
        if (input.isSpecial8hCapEmployee && !input.specialSundayOtEnabled) {
          // Special 4-employee rule: Sunday OT does not apply unless explicitly enabled by Admin
          continue;
        }
        const sundayActual = day.approvedSundayOtHours ?? day.actualWorkedHours;
        if (sundayActual > 0) {
          sundayOtPayableHours += this.overtimeCalcService.calculateSundayOvertimeHours({
            actualHours: sundayActual,
            thresholdHours: input.settings.sundayOtThresholdHours,
            payableAtThresholdHours: input.settings.sundayOtPayableHours,
            extraHoursPolicy: input.settings.sundayOtExtraHoursPolicy,
            maxPayableHours: input.settings.sundayOtMaxPayableHours,
          });
        }
        continue;
      }

      // Normal / Festival-adjusted working day
      if (input.isSpecial8hCapEmployee) {
        // Special 4-employee rule:
        // < 8h -> actual hours; 8h -> 8h; > 8h -> capped at 8h. No OT. Grace does not change payable hours.
        const cappedHours = Math.min(day.actualWorkedHours, 8);
        totalRegularHours += cappedHours;
      } else {
        // Standard employee:
        // Festival carry-forward (e.g. 7h + 9h) is included in regular salary, NOT treated as OT
        if (day.isFestivalAdjustedDay) {
          festivalAdjustmentHours += Math.max(0, day.requiredHours - shiftHours);
        }
        const payableRegularForDay = Math.min(day.actualWorkedHours, day.requiredHours);
        totalRegularHours += payableRegularForDay;

        totalDeviationMinutes += Math.max(0, day.qualifyingDeviationMinutes || 0);

        if (input.settings.regularOvertimeEnabled && day.approvedRegularOtHours > 0) {
          regularOtHours += this.overtimeCalcService.calculateRegularOvertimeHours(
            day.approvedRegularOtHours,
          );
        }
      }
    }

    totalRegularHours = Number(totalRegularHours.toFixed(2));
    regularOtHours = Number(regularOtHours.toFixed(2));
    sundayOtPayableHours = Number(sundayOtPayableHours.toFixed(2));
    holidayOtPayableHours = Number(holidayOtPayableHours.toFixed(2));

    const regularSalary = Math.round(totalRegularHours * perHourSalary);

    // Grace period bonus evaluated completely separately from OT
    const graceEval = input.isSpecial8hCapEmployee
      ? { eligible: false, bonusAmount: 0, totalQualifyingDeviationMinutes: 0, graceAllowanceMinutes: input.settings.gracePeriodMinutes }
      : this.attendanceCalcService.evaluateMonthlyGraceBonus(
          totalDeviationMinutes,
          input.settings.gracePeriodMinutes,
          input.settings.graceBonusAmount,
        );

    const regularOvertimeAmount = Math.round(
      regularOtHours * perHourSalary * input.settings.regularOvertimeRateMultiplier,
    );
    const sundayOvertimeAmount = Math.round(sundayOtPayableHours * perHourSalary);
    const holidaySalary = Math.round(
      (paidHolidayHours + holidayOtPayableHours) * perHourSalary,
    );
    const holidayOvertimeAmount = Math.round(holidayOtPayableHours * perHourSalary);

    const leaveDeductions = Math.round(unpaidLeaveDays * perDaySalary);
    const otherDeductions = Math.round(input.otherDeductions ?? 0);

    const totalSalary =
      regularSalary +
      graceEval.bonusAmount +
      regularOvertimeAmount +
      sundayOvertimeAmount +
      holidayOvertimeAmount;

    const totalDeductions = leaveDeductions + otherDeductions;
    const netPayableSalary = Math.max(0, totalSalary - totalDeductions);

    const explanationBreakdown = [
      {
        component: 'Regular Salary',
        formula: `${totalRegularHours} hrs × ₹${perHourSalary}/hr (includes paid holidays & festival carry-forward)`,
        amount: regularSalary,
      },
      {
        component: 'Grace Period Bonus',
        formula: input.isSpecial8hCapEmployee
          ? 'Not applicable under Special 8-Hour Cap Policy'
          : `Deviation ${graceEval.totalQualifyingDeviationMinutes} min vs ${graceEval.graceAllowanceMinutes} min allowance → ${graceEval.eligible ? 'Eligible' : 'Cancelled'}`,
        amount: graceEval.bonusAmount,
      },
      {
        component: 'Regular Overtime',
        formula: `${regularOtHours} hrs × ₹${perHourSalary}/hr × ${input.settings.regularOvertimeRateMultiplier}`,
        amount: regularOvertimeAmount,
      },
      {
        component: 'Sunday Overtime',
        formula: `${sundayOtPayableHours} payable hrs × ₹${perHourSalary}/hr (Threshold ${input.settings.sundayOtThresholdHours}h → ${input.settings.sundayOtPayableHours}h)`,
        amount: sundayOvertimeAmount,
      },
      {
        component: 'Holiday Overtime',
        formula: `${holidayOtPayableHours} payable hrs × ₹${perHourSalary}/hr`,
        amount: holidayOvertimeAmount,
      },
      {
        component: 'Leave Deductions (Unpaid / Absent)',
        formula: `${unpaidLeaveDays} day(s) × ₹${perDaySalary}/day`,
        amount: -leaveDeductions,
      },
      {
        component: 'Other Statutory / Loan Deductions',
        formula: 'PF + ESI + PT + Loans + Advances',
        amount: -otherDeductions,
      },
    ];

    return {
      staffId: input.staffId,
      employeeId: input.employeeId,
      policyApplied: input.isSpecial8hCapEmployee ? 'SPECIAL_8H_CAP' : 'STANDARD',
      perDaySalary,
      perHourSalary,
      totalRegularHours,
      regularSalary,
      totalQualifyingDeviationMinutes: graceEval.totalQualifyingDeviationMinutes,
      graceBonusEligible: graceEval.eligible,
      graceBonus: graceEval.bonusAmount,
      festivalAdjustmentHours: Number(festivalAdjustmentHours.toFixed(2)),
      regularOvertimeHours: regularOtHours,
      regularOvertimeAmount,
      sundayOvertimeHours: sundayOtPayableHours,
      sundayOvertimeAmount,
      holidayOvertimeHours: holidayOtPayableHours,
      holidaySalary,
      leaveDeductions,
      otherDeductions,
      totalSalary,
      totalDeductions,
      netPayableSalary,
      explanationBreakdown,
    };
  }

  async calculateForEmployee(staffId: string, month: string, performedBy?: string) {
    const staff = await this.prisma.staff.findUnique({
      where: { id: staffId },
      include: {
        staffStatutory: true,
        salaryStructures: {
          where: { isCurrent: true },
          include: { component: true },
        },
        salaryPolicies: {
          where: { isActive: true },
          include: { policy: true },
        },
      },
    });
    if (!staff) throw new NotFoundException('Staff not found');

    const settings = await this.hrSettingsService.getSettings();
    const [y, m] = month.split('-').map(Number);
    const startDate = new Date(y, m - 1, 1);
    const endDate = new Date(y, m, 1);

    const [
      attendances,
      holidays,
      overtimeRecords,
      leaves,
      existingPayroll,
      approvedBonuses,
      activeLoans,
      activeAdvances,
      statutorySettings,
    ] = await Promise.all([
      this.prisma.attendance.findMany({
        where: { staffId, date: { gte: startDate, lt: endDate } },
        orderBy: { date: 'asc' },
      }),
      this.prisma.holiday.findMany({
        where: { isActive: true, date: { gte: startDate, lt: endDate } },
      }),
      this.prisma.overtimeRecord.findMany({
        where: {
          staffId,
          month,
          status: OvertimeStatus.APPROVED,
          isPaid: false,
        },
      }),
      this.prisma.leaveApplication.findMany({
        where: {
          staffId,
          status: 'APPROVED',
          fromDate: { lt: endDate },
          toDate: { gte: startDate },
        },
        include: { leaveType: true },
      }),
      this.prisma.payroll.findUnique({
        where: { staffId_month: { staffId, month } },
      }),
      this.prisma.bonusRecord.findMany({
        where: { staffId, bonusMonth: month, approvalStatus: 'APPROVED' },
      }),
      this.prisma.staffLoan.findMany({
        where: { staffId, status: 'ACTIVE' },
      }),
      this.prisma.staffAdvance.findMany({
        where: { staffId, status: { in: ['DISBURSED', 'REPAYING'] }, balanceRemaining: { gt: 0 } },
      }),
      this.prisma.statutorySettings.findFirst(),
    ]);

    // 1. Derive Basic, DA, HRA, Gross & Configured Deductions from Current Structure Configuration
    let structureBasic = 0;
    let structureDa = 0;
    let structureHra = 0;
    let structureGross = 0;
    let structureFixedDeductions = 0;

    if (staff.salaryStructures && staff.salaryStructures.length > 0) {
      for (const item of staff.salaryStructures) {
        const comp = item.component;
        if (!comp) continue;
        if (comp.type === 'EARNING') {
          let val = Number(item.amount || 0);
          if (item.calculationType === 'PER_DAY') val *= settings.workingDaysPerMonth;
          else if (item.calculationType === 'PER_HOUR') val *= settings.regularShiftHours * settings.workingDaysPerMonth;
          if (item.calculationType !== 'PERCENTAGE_OF_BASIC' && item.calculationType !== 'PERCENTAGE_OF_GROSS') {
            structureGross += val;
            if (comp.code === 'BASIC') structureBasic = val;
            else if (comp.code === 'DA') structureDa = val;
            else if (comp.code === 'HRA') structureHra = val;
          }
        }
      }
      for (const item of staff.salaryStructures) {
        const comp = item.component;
        if (!comp || comp.type !== 'EARNING') continue;
        if (item.calculationType === 'PERCENTAGE_OF_BASIC' && structureBasic > 0) {
          const val = Math.round((structureBasic * Number(item.percentage || 0)) / 100);
          structureGross += val;
          if (comp.code === 'DA') structureDa = val;
          else if (comp.code === 'HRA') structureHra = val;
        }
      }
      const baseGrossBeforePct = structureGross || staff.salary || 0;
      for (const item of staff.salaryStructures) {
        const comp = item.component;
        if (!comp || comp.type !== 'EARNING') continue;
        if (item.calculationType === 'PERCENTAGE_OF_GROSS') {
          const val = Math.round((baseGrossBeforePct * Number(item.percentage || 0)) / 100);
          structureGross += val;
        }
      }
      for (const item of staff.salaryStructures) {
        const comp = item.component;
        if (!comp || comp.type !== 'DEDUCTION') continue;
        if (comp.code === 'PF' || comp.code === 'PROVIDENT_FUND' || comp.code === 'ESI' || comp.code === 'PT') continue;
        if (item.calculationType === 'FIXED') {
          structureFixedDeductions += Number(item.amount || 0);
        }
      }
    }

    const effectiveGrossSalary =
      structureGross > 0
        ? structureGross
        : staff.staffStatutory?.grossSalary ?? staff.salary ?? 0;
    const effectiveBasicSalary =
      structureBasic > 0
        ? structureBasic
        : staff.staffStatutory?.basicSalary ?? Math.round(effectiveGrossSalary * 0.5);
    const effectiveDa = structureDa > 0 ? structureDa : Math.round(effectiveBasicSalary * 0.1);
    const effectiveHra = structureHra > 0 ? structureHra : Math.round(effectiveGrossSalary * 0.3);

    const specialPolicyEntry = staff.salaryPolicies.find(
      (p) => p.policy.policyType === SalaryPolicyType.SPECIAL_8H_CAP,
    );
    const isSpecialBySetting =
      settings.specialEmployeeIds.includes(staff.id) ||
      settings.specialEmployeeIds.includes(staff.employeeId);
    const isSpecial = Boolean(specialPolicyEntry) || isSpecialBySetting;

    const holidayMap = new Map(
      holidays.map((h) => [this.attendanceCalcService.formatDateInTimezone(h.date, settings.timezone), h]),
    );

    const otByDate = new Map<string, { regular: number; sunday: number; holiday: number }>();
    for (const ot of overtimeRecords) {
      const key = this.attendanceCalcService.formatDateInTimezone(ot.date, settings.timezone);
      const curr = otByDate.get(key) || { regular: 0, sunday: 0, holiday: 0 };
      if (ot.type === OvertimeType.REGULAR) curr.regular += ot.payableHours;
      if (ot.type === OvertimeType.SUNDAY) curr.sunday += ot.actualHours;
      if (ot.type === OvertimeType.HOLIDAY) curr.holiday += ot.actualHours;
      otByDate.set(key, curr);
    }

    const dailyRecords: PureSalaryCalculationInput['dailyRecords'] = [];
    const seenDates = new Set<string>();

    for (const att of attendances) {
      const dateStr = this.attendanceCalcService.formatDateInTimezone(att.date, settings.timezone);
      seenDates.add(dateStr);
      const holiday = holidayMap.get(dateStr);
      const dayOfWeek = att.date.getDay();
      const ot = otByDate.get(dateStr);

      const deviation = (att.lateMinutes || 0) + (att.earlyMinutes || 0);

      dailyRecords.push({
        date: dateStr,
        status: att.status,
        actualWorkedHours: att.workingHours ?? 0,
        requiredHours: att.requiredHours ?? settings.regularShiftHours,
        qualifyingDeviationMinutes: deviation,
        isSunday: dayOfWeek === 0 || att.isSundayWork,
        isPaidHoliday: Boolean(holiday?.isPaid) || att.status === 'HOLIDAY',
        isPaidLeave: false,
        isUnpaidLeave: att.status === 'ABSENT' || att.status === 'ON_LEAVE',
        approvedRegularOtHours: ot?.regular ?? att.overtimeHours ?? 0,
        approvedSundayOtHours: ot?.sunday,
        approvedHolidayOtHours: ot?.holiday,
        isFestivalAdjustedDay: Boolean(att.festivalAdjustmentId),
      });
    }

    // Add paid holidays that have no attendance row so regular salary is never deducted
    for (const [dateStr, holiday] of holidayMap.entries()) {
      if (!seenDates.has(dateStr) && holiday.isPaid) {
        dailyRecords.push({
          date: dateStr,
          status: 'HOLIDAY',
          actualWorkedHours: settings.regularShiftHours,
          requiredHours: settings.regularShiftHours,
          qualifyingDeviationMinutes: 0,
          isSunday: false,
          isPaidHoliday: true,
          isPaidLeave: false,
          isUnpaidLeave: false,
          approvedRegularOtHours: 0,
        });
      }
    }

    // 2. Payroll & Compensation: Bonuses + Statutory (PF/ESI/PT) + Loans + Advances
    const approvedBonusTotal = approvedBonuses.reduce((s, b) => s + Number(b.amount || 0), 0);

    let loanEmiDeduction = 0;
    for (const loan of activeLoans) {
      const skipMonths: string[] = JSON.parse(loan.skipMonths || '[]');
      if (!skipMonths.includes(month)) {
        loanEmiDeduction += Number(loan.emiAmount || 0);
      }
    }
    const advanceDeduction = activeAdvances.reduce(
      (s, adv) => s + Math.min(Number(adv.monthlyDeduction || 0), Number(adv.balanceRemaining || 0)),
      0,
    );

    let statutoryDeductions = 0;
    if (existingPayroll) {
      statutoryDeductions =
        existingPayroll.pfDeduction +
        existingPayroll.esiDeduction +
        existingPayroll.ptDeduction +
        existingPayroll.tdsDeduction;
    } else if (statutorySettings) {
      const pfEligible = staff.staffStatutory?.pfEnabled !== false && !staff.staffStatutory?.isStipend;
      if (statutorySettings.pfEnabled && pfEligible) {
        const pfWage = Math.min(effectiveBasicSalary + effectiveDa, statutorySettings.pfWageLimit || 15000);
        statutoryDeductions += Math.round((pfWage * (statutorySettings.pfEmployeeRate || 12)) / 100);
      }
      const esiEligible = staff.staffStatutory?.esiEnabled !== false && !staff.staffStatutory?.isStipend;
      const esiBase = effectiveBasicSalary + effectiveDa + effectiveHra;
      if (statutorySettings.esiEnabled && esiEligible && esiBase <= (statutorySettings.esiWageLimit || 21000)) {
        statutoryDeductions += Math.round((esiBase * (statutorySettings.esiEmployeeRate || 0.75)) / 100);
      }
      if (statutorySettings.ptEnabled && effectiveGrossSalary > 0) {
        statutoryDeductions += Number(statutorySettings.ptAmount || 0);
      }
    }

    const otherDeductions =
      statutoryDeductions +
      (existingPayroll ? existingPayroll.loanEMIDeduction + existingPayroll.advanceDeduction : loanEmiDeduction + advanceDeduction) +
      structureFixedDeductions;

    const result = this.calculatePureMonthlySalary({
      staffId: staff.id,
      employeeId: staff.employeeId,
      monthlyBasicSalary: effectiveBasicSalary,
      monthlyGrossSalary: effectiveGrossSalary,
      workingDaysPerMonth: settings.workingDaysPerMonth,
      regularShiftHours: settings.regularShiftHours,
      isSpecial8hCapEmployee: isSpecial,
      specialSundayOtEnabled: Boolean(specialPolicyEntry?.sundayOtExplicitlyEnabled),
      settings,
      dailyRecords,
      otherDeductions,
    });

    if (approvedBonusTotal > 0) {
      result.totalSalary += Math.round(approvedBonusTotal);
      result.netPayableSalary = Math.max(0, result.totalSalary - result.totalDeductions);
      result.explanationBreakdown.push({
        component: 'Approved Compensation Bonuses',
        formula: `${approvedBonuses.length} approved bonus record(s) for ${month}`,
        amount: Math.round(approvedBonusTotal),
      });
    }

    const saved = await this.prisma.salaryTransaction.upsert({
      where: { staffId_month: { staffId, month } },
      update: {
        regularHours: result.totalRegularHours,
        regularSalary: result.regularSalary,
        graceBonus: result.graceBonus,
        regularOvertimeHours: result.regularOvertimeHours,
        regularOvertimeAmount: result.regularOvertimeAmount,
        sundayOvertimeHours: result.sundayOvertimeHours,
        sundayOvertimeAmount: result.sundayOvertimeAmount,
        holidayOvertimeHours: result.holidayOvertimeHours,
        holidaySalary: result.holidaySalary,
        festivalAdjustmentHours: result.festivalAdjustmentHours,
        leaveDeductions: result.leaveDeductions,
        otherDeductions: result.otherDeductions,
        totalSalary: result.totalSalary,
        totalDeductions: result.totalDeductions,
        netPayableSalary: result.netPayableSalary,
        policyApplied: result.policyApplied,
        breakdown: result as any,
        status: SalaryCalcStatus.CALCULATED,
      },
      create: {
        staffId,
        month,
        regularHours: result.totalRegularHours,
        regularSalary: result.regularSalary,
        graceBonus: result.graceBonus,
        regularOvertimeHours: result.regularOvertimeHours,
        regularOvertimeAmount: result.regularOvertimeAmount,
        sundayOvertimeHours: result.sundayOvertimeHours,
        sundayOvertimeAmount: result.sundayOvertimeAmount,
        holidayOvertimeHours: result.holidayOvertimeHours,
        holidaySalary: result.holidaySalary,
        festivalAdjustmentHours: result.festivalAdjustmentHours,
        leaveDeductions: result.leaveDeductions,
        otherDeductions: result.otherDeductions,
        totalSalary: result.totalSalary,
        totalDeductions: result.totalDeductions,
        netPayableSalary: result.netPayableSalary,
        policyApplied: result.policyApplied,
        breakdown: result as any,
        status: SalaryCalcStatus.CALCULATED,
      },
    });

    await this.prisma.salaryCalculationLog.create({
      data: {
        staffId,
        month,
        action: 'CALCULATE',
        policyType: result.policyApplied,
        details: result as any,
        performedBy,
      },
    });

    return {
      transaction: saved,
      calculation: result,
      staff: {
        id: staff.id,
        employeeId: staff.employeeId,
        name: staff.name,
        department: staff.department,
        designation: staff.designation,
      },
      approvedLeavesCount: leaves.length,
    };
  }

  async getCalculationLogs(month?: string, staffId?: string) {
    return this.prisma.salaryCalculationLog.findMany({
      where: {
        ...(month && { month }),
        ...(staffId && { staffId }),
      },
      include: {
        staff: { select: { id: true, employeeId: true, name: true, department: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }
}
