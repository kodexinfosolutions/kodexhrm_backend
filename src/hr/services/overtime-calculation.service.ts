import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { HrSettingsService } from './hr-settings.service';
import { OvertimeStatus, OvertimeType } from '@prisma/client';

export interface SundayOtInput {
  actualHours: number;
  thresholdHours?: number;
  payableAtThresholdHours?: number;
  extraHoursPolicy?: 'CAP_AT_PAYABLE' | 'ADD_EXTRA' | 'CAP_AT_MAX';
  maxPayableHours?: number | null;
}

@Injectable()
export class OvertimeCalculationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly hrSettingsService: HrSettingsService,
  ) {}

  /**
   * Sunday Overtime Rule:
   * - actualHours < thresholdHours (e.g. 5h, 6.5h < 7h) -> pay actualHours
   * - actualHours === thresholdHours (7h) -> pay payableAtThresholdHours (8h)
   * - actualHours > thresholdHours -> apply extraHoursPolicy (ADD_EXTRA / CAP_AT_PAYABLE / CAP_AT_MAX)
   * - Grace period is NEVER included in Sunday overtime calculations.
   */
  calculateSundayOvertimeHours(input: SundayOtInput): number {
    const actual = Math.max(0, Number(input.actualHours || 0));
    const threshold = input.thresholdHours ?? 7;
    const payableAtThreshold = input.payableAtThresholdHours ?? 8;
    const policy = input.extraHoursPolicy ?? 'ADD_EXTRA';

    if (actual <= 0) return 0;
    if (actual < threshold) {
      return Number(actual.toFixed(2));
    }
    if (actual === threshold) {
      return Number(payableAtThreshold.toFixed(2));
    }

    // actual > threshold
    if (policy === 'CAP_AT_PAYABLE') {
      return Number(payableAtThreshold.toFixed(2));
    }
    if (policy === 'CAP_AT_MAX') {
      const cap = input.maxPayableHours ?? payableAtThreshold;
      return Number(Math.min(actual + (payableAtThreshold - threshold), cap).toFixed(2));
    }
    // ADD_EXTRA: 8h + extra hours beyond threshold (e.g. 9h worked -> 8 + 2 = 10h, or capped if maxPayableHours set)
    const computed = payableAtThreshold + (actual - threshold);
    if (input.maxPayableHours !== null && input.maxPayableHours !== undefined) {
      return Number(Math.min(computed, input.maxPayableHours).toFixed(2));
    }
    return Number(computed.toFixed(2));
  }

  /**
   * Regular Overtime is strictly independent of grace period, late arrival, or early departure.
   * Only actual approved overtime hours are payable.
   */
  calculateRegularOvertimeHours(approvedOvertimeHours: number): number {
    return Number(Math.max(0, Number(approvedOvertimeHours || 0)).toFixed(2));
  }

  async createOvertimeRecord(dto: {
    staffId: string;
    date: string;
    type: OvertimeType;
    actualHours: number;
    hourlyRate?: number;
    notes?: string;
    autoApprove?: boolean;
    approvedBy?: string;
  }) {
    const settings = await this.hrSettingsService.getSettings();
    const staff = await this.prisma.staff.findUnique({
      where: { id: dto.staffId },
      include: { staffStatutory: true },
    });
    if (!staff) throw new NotFoundException('Staff not found');

    const dateObj = new Date(dto.date);
    const month = dto.date.slice(0, 7);

    // Prevent duplicate payment for the same staff/date/type
    const existing = await this.prisma.overtimeRecord.findUnique({
      where: {
        staffId_date_type: {
          staffId: dto.staffId,
          date: dateObj,
          type: dto.type,
        },
      },
    });
    if (existing?.isPaid) {
      throw new BadRequestException(
        'Overtime for this employee, date, and type has already been paid. Duplicate payment prevented.',
      );
    }

    const baseSalary = staff.staffStatutory?.grossSalary ?? staff.salary ?? 0;
    const computedHourlyRate =
      dto.hourlyRate ??
      (baseSalary > 0
        ? Number((baseSalary / settings.workingDaysPerMonth / settings.regularShiftHours).toFixed(2))
        : 0);

    let payableHours = dto.actualHours;
    if (dto.type === OvertimeType.SUNDAY) {
      payableHours = this.calculateSundayOvertimeHours({
        actualHours: dto.actualHours,
        thresholdHours: settings.sundayOtThresholdHours,
        payableAtThresholdHours: settings.sundayOtPayableHours,
        extraHoursPolicy: settings.sundayOtExtraHoursPolicy,
        maxPayableHours: settings.sundayOtMaxPayableHours,
      });
    } else if (dto.type === OvertimeType.REGULAR) {
      payableHours = this.calculateRegularOvertimeHours(dto.actualHours);
    } else if (dto.type === OvertimeType.HOLIDAY) {
      payableHours = Number((dto.actualHours * settings.holidayOtMultiplier).toFixed(2));
    }

    const amount = Number((payableHours * computedHourlyRate).toFixed(2));
    const status = dto.autoApprove ? OvertimeStatus.APPROVED : OvertimeStatus.PENDING;

    return this.prisma.overtimeRecord.upsert({
      where: {
        staffId_date_type: {
          staffId: dto.staffId,
          date: dateObj,
          type: dto.type,
        },
      },
      update: {
        actualHours: dto.actualHours,
        payableHours,
        hourlyRate: computedHourlyRate,
        amount,
        status,
        notes: dto.notes,
        ...(dto.autoApprove && { approvedBy: dto.approvedBy, approvedAt: new Date() }),
      },
      create: {
        staffId: dto.staffId,
        date: dateObj,
        month,
        type: dto.type,
        actualHours: dto.actualHours,
        payableHours,
        hourlyRate: computedHourlyRate,
        amount,
        status,
        notes: dto.notes,
        ...(dto.autoApprove && { approvedBy: dto.approvedBy, approvedAt: new Date() }),
      },
    });
  }

  async approveOvertime(id: string, approvedBy?: string) {
    const record = await this.prisma.overtimeRecord.findUnique({ where: { id } });
    if (!record) throw new NotFoundException('Overtime record not found');
    if (record.isPaid) {
      throw new BadRequestException('Overtime record is already paid');
    }

    const updated = await this.prisma.overtimeRecord.update({
      where: { id },
      data: {
        status: OvertimeStatus.APPROVED,
        approvedBy,
        approvedAt: new Date(),
      },
    });

    await this.prisma.salaryCalculationLog.create({
      data: {
        staffId: record.staffId,
        month: record.month,
        action: 'OVERTIME_APPROVE',
        policyType: record.type,
        details: {
          overtimeRecordId: record.id,
          actualHours: record.actualHours,
          payableHours: record.payableHours,
          amount: record.amount,
        },
        performedBy: approvedBy,
      },
    });

    return updated;
  }

  async rejectOvertime(id: string, reason: string, rejectedBy?: string) {
    const record = await this.prisma.overtimeRecord.findUnique({ where: { id } });
    if (!record) throw new NotFoundException('Overtime record not found');
    if (record.isPaid) {
      throw new BadRequestException('Cannot reject an already paid overtime record');
    }

    return this.prisma.overtimeRecord.update({
      where: { id },
      data: {
        status: OvertimeStatus.REJECTED,
        rejectionReason: reason,
        approvedBy: rejectedBy,
      },
    });
  }

  async listOvertimeRecords(filters: {
    month?: string;
    staffId?: string;
    type?: OvertimeType;
    status?: OvertimeStatus;
  }) {
    return this.prisma.overtimeRecord.findMany({
      where: {
        ...(filters.month && { month: filters.month }),
        ...(filters.staffId && { staffId: filters.staffId }),
        ...(filters.type && { type: filters.type }),
        ...(filters.status && { status: filters.status }),
      },
      include: {
        staff: {
          select: { id: true, employeeId: true, name: true, department: true, designation: true },
        },
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    });
  }

  /**
   * Fetches/derives overtime records from ESSL biometric punch logs and ESSL-synced attendance.
   * Overtime is never entered manually; it is calculated from ESSL records against shift/Sunday/holiday rules.
   */
  async syncFromESSL(month?: string, staffId?: string) {
    const settings = await this.hrSettingsService.getSettings();
    const targetMonth =
      month ||
      new Intl.DateTimeFormat('en-CA', {
        timeZone: settings.timezone || 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
      }).format(new Date());

    const [y, m] = targetMonth.split('-').map(Number);
    const startDate = new Date(y, m - 1, 1);
    const endDate = new Date(y, m, 1);

    const [punchLogs, esslAttendances, holidays] = await Promise.all([
      this.prisma.eSSLPunchLog.findMany({
        where: {
          punchTime: { gte: startDate, lt: endDate },
          ...(staffId ? { staffId } : {}),
        },
        orderBy: { punchTime: 'asc' },
      }),
      this.prisma.attendance.findMany({
        where: {
          date: { gte: startDate, lt: endDate },
          ...(staffId ? { staffId } : {}),
          OR: [{ isESSLSync: true }, { punchMethod: 'BIOMETRIC' }],
        },
        include: {
          staff: {
            include: {
              staffStatutory: true,
              shiftAssignments: { where: { isCurrent: true }, include: { shift: true } },
            },
          },
        },
      }),
      this.prisma.holiday.findMany({
        where: { isActive: true, date: { gte: startDate, lt: endDate } },
      }),
    ]);

    const holidaySet = new Set(
      holidays.map((h) => h.date.toISOString().slice(0, 10)),
    );

    // Build punch map by staffId + date from raw ESSLPunchLog
    const punchByStaffDate = new Map<string, { staffId: string; dateStr: string; first: Date; last: Date }>();
    for (const log of punchLogs) {
      if (!log.staffId) continue;
      const dateStr = new Intl.DateTimeFormat('en-CA', {
        timeZone: settings.timezone || 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(log.punchTime);
      const key = `${log.staffId}__${dateStr}`;
      const existing = punchByStaffDate.get(key);
      if (!existing) {
        punchByStaffDate.set(key, { staffId: log.staffId, dateStr, first: log.punchTime, last: log.punchTime });
      } else {
        if (log.punchTime < existing.first) existing.first = log.punchTime;
        if (log.punchTime > existing.last) existing.last = log.punchTime;
      }
    }

    let syncedCount = 0;
    let skippedPaidCount = 0;

    // 1. Sync from ESSL-synced attendance records
    for (const att of esslAttendances) {
      const dateStr = att.date.toISOString().slice(0, 10);
      const isHoliday = holidaySet.has(dateStr) || att.isHolidayWork || att.status === 'HOLIDAY';
      const isSunday = att.date.getDay() === 0 || att.isSundayWork;
      const shiftHours = att.staff?.shiftAssignments?.[0]?.shift?.totalWorkingHours ?? settings.regularShiftHours;

      let type: OvertimeType = OvertimeType.REGULAR;
      let actualOtHours = Number(att.overtimeHours || 0);

      if (isHoliday) {
        type = OvertimeType.HOLIDAY;
        actualOtHours = Number(att.workingHours || att.overtimeHours || 0);
      } else if (isSunday) {
        type = OvertimeType.SUNDAY;
        actualOtHours = Number(att.workingHours || att.overtimeHours || 0);
      } else if (actualOtHours <= 0 && att.workingHours && att.workingHours > shiftHours) {
        actualOtHours = Number((att.workingHours - shiftHours).toFixed(2));
      }

      if (actualOtHours <= 0) continue;

      const existing = await this.prisma.overtimeRecord.findUnique({
        where: { staffId_date_type: { staffId: att.staffId, date: att.date, type } },
      });
      if (existing?.isPaid) {
        skippedPaidCount += 1;
        continue;
      }

      await this.createOvertimeRecord({
        staffId: att.staffId,
        date: dateStr,
        type,
        actualHours: actualOtHours,
        notes: 'Fetched automatically from ESSL Biometric Attendance',
        autoApprove: false,
      });
      syncedCount += 1;
    }

    // 2. Also process any raw ESSLPunchLog pairs that don't yet have an attendance OT entry
    for (const [, entry] of punchByStaffDate.entries()) {
      const diffHours = Number(((entry.last.getTime() - entry.first.getTime()) / (1000 * 60 * 60)).toFixed(2));
      if (diffHours <= 0) continue;

      const dateObj = new Date(entry.dateStr);
      const isHoliday = holidaySet.has(entry.dateStr);
      const isSunday = dateObj.getDay() === 0;

      let type: OvertimeType = OvertimeType.REGULAR;
      let otHours = 0;

      if (isHoliday) {
        type = OvertimeType.HOLIDAY;
        otHours = diffHours;
      } else if (isSunday) {
        type = OvertimeType.SUNDAY;
        otHours = diffHours;
      } else if (diffHours > settings.regularShiftHours) {
        otHours = Number((diffHours - settings.regularShiftHours).toFixed(2));
      }

      if (otHours <= 0) continue;

      const existing = await this.prisma.overtimeRecord.findUnique({
        where: { staffId_date_type: { staffId: entry.staffId, date: dateObj, type } },
      });
      if (existing?.isPaid) {
        skippedPaidCount += 1;
        continue;
      }
      if (!existing) {
        await this.createOvertimeRecord({
          staffId: entry.staffId,
          date: entry.dateStr,
          type,
          actualHours: otHours,
          notes: 'Fetched automatically from ESSL Punch Logs',
          autoApprove: false,
        });
        syncedCount += 1;
      }
    }

    return {
      month: targetMonth,
      syncedCount,
      skippedPaidCount,
      message: `Synced ${syncedCount} overtime record(s) from ESSL`,
    };
  }
}
