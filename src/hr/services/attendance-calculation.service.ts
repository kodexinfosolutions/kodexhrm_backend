import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { HrSettingsService } from './hr-settings.service';

export interface PunchEvaluationInput {
  checkIn?: string | null;
  checkOut?: string | null;
  shiftStartTime: string;
  shiftEndTime: string;
  breakDurationMinutes?: number;
  isNightShift?: boolean;
  requiredHours?: number;
  approvedEarlyLeaveHours?: number;
  graceAllowanceMinutes?: number;
}

export interface PunchEvaluationResult {
  actualWorkingHours: number;
  requiredHours: number;
  lateMinutes: number;
  earlyDepartureMinutes: number;
  qualifyingDeviationMinutes: number;
  isLate: boolean;
  isEarlyOut: boolean;
  missingPunch: boolean;
}

export interface GraceBonusEvaluation {
  totalQualifyingDeviationMinutes: number;
  graceAllowanceMinutes: number;
  eligible: boolean;
  bonusAmount: number;
}

@Injectable()
export class AttendanceCalculationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly hrSettingsService: HrSettingsService,
  ) {}

  /**
   * Parses "HH:mm" into total minutes from midnight.
   */
  parseTimeToMinutes(timeStr: string): number {
    const [hStr, mStr] = String(timeStr || '00:00').trim().split(':');
    const h = Number(hStr || 0);
    const m = Number(mStr || 0);
    if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) {
      throw new BadRequestException(`Invalid time format '${timeStr}'. Expected HH:mm`);
    }
    return h * 60 + m;
  }

  /**
   * Formats date in Asia/Kolkata (or configured timezone) as YYYY-MM-DD.
   */
  formatDateInTimezone(date: Date, timeZone = 'Asia/Kolkata'): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  }

  /**
   * Pure evaluation of a single attendance punch pair against shift & required hours.
   * Note: Grace period NEVER alters actualWorkingHours or overtimeHours.
   */
  evaluatePunch(input: PunchEvaluationInput): PunchEvaluationResult {
    const breakMin = Math.max(0, input.breakDurationMinutes ?? 0);
    const shiftStartMin = this.parseTimeToMinutes(input.shiftStartTime);
    let shiftEndMin = this.parseTimeToMinutes(input.shiftEndTime);

    const crossesMidnight = Boolean(input.isNightShift) || shiftEndMin <= shiftStartMin;
    if (crossesMidnight && shiftEndMin <= shiftStartMin) {
      shiftEndMin += 24 * 60;
    }

    const scheduledNetHours = Number(
      Math.max(0, (shiftEndMin - shiftStartMin - breakMin) / 60).toFixed(2),
    );
    const requiredHours = Number((input.requiredHours ?? scheduledNetHours).toFixed(2));

    if (!input.checkIn || !input.checkOut) {
      // Missing check-in or check-out: cannot compute full duration automatically
      let lateMinutes = 0;
      if (input.checkIn) {
        const checkInMin = this.parseTimeToMinutes(input.checkIn);
        if (checkInMin > shiftStartMin) {
          lateMinutes = checkInMin - shiftStartMin;
        }
      }
      return {
        actualWorkingHours: 0,
        requiredHours,
        lateMinutes,
        earlyDepartureMinutes: 0,
        qualifyingDeviationMinutes: lateMinutes,
        isLate: lateMinutes > 0,
        isEarlyOut: false,
        missingPunch: true,
      };
    }

    const checkInMin = this.parseTimeToMinutes(input.checkIn);
    let checkOutMin = this.parseTimeToMinutes(input.checkOut);
    if (crossesMidnight && checkOutMin <= checkInMin) {
      checkOutMin += 24 * 60;
    }

    const lateMinutes = checkInMin > shiftStartMin ? checkInMin - shiftStartMin : 0;

    // Effective expected end reflects festival adjustment or approved early departure
    const approvedEarlyMin = Math.round((input.approvedEarlyLeaveHours ?? 0) * 60);
    const effectiveEndMin =
      requiredHours !== scheduledNetHours
        ? shiftStartMin + Math.round(requiredHours * 60) + breakMin
        : shiftEndMin - approvedEarlyMin;

    const earlyDepartureMinutes =
      checkOutMin < effectiveEndMin ? effectiveEndMin - checkOutMin : 0;

    const rawPresenceMin = Math.max(0, checkOutMin - checkInMin);
    const netWorkedMin = Math.max(0, rawPresenceMin - breakMin);
    const actualWorkingHours = Number((netWorkedMin / 60).toFixed(2));

    // Qualifying deviation avoids double-counting: sum of late arrival + unapproved early departure
    const qualifyingDeviationMinutes = lateMinutes + earlyDepartureMinutes;

    return {
      actualWorkingHours,
      requiredHours,
      lateMinutes,
      earlyDepartureMinutes,
      qualifyingDeviationMinutes,
      isLate: lateMinutes > 0,
      isEarlyOut: earlyDepartureMinutes > 0,
      missingPunch: false,
    };
  }

  /**
   * Evaluates whether total qualifying deviation is within the grace period allowance.
   * <= 60 min -> Rs 500 bonus; >= 61 min -> Rs 0.
   */
  evaluateMonthlyGraceBonus(
    totalQualifyingDeviationMinutes: number,
    graceAllowanceMinutes = 60,
    configuredBonusAmount = 500,
  ): GraceBonusEvaluation {
    const deviation = Math.max(0, Math.round(totalQualifyingDeviationMinutes));
    const eligible = deviation <= graceAllowanceMinutes;
    return {
      totalQualifyingDeviationMinutes: deviation,
      graceAllowanceMinutes,
      eligible,
      bonusAmount: eligible ? configuredBonusAmount : 0,
    };
  }

  async getRequiredHoursForDate(staffId: string, date: Date, defaultShiftHours: number) {
    const festivalEntry = await this.prisma.festivalAdjustmentEmployee.findFirst({
      where: {
        staffId,
        adjustment: {
          OR: [{ festivalDate: date }, { nextWorkingDate: date }],
        },
      },
      include: { adjustment: true },
    });

    if (festivalEntry?.adjustment) {
      const adj = festivalEntry.adjustment;
      const targetStr = this.formatDateInTimezone(date);
      const festStr = this.formatDateInTimezone(adj.festivalDate);
      const nextStr = this.formatDateInTimezone(adj.nextWorkingDate);

      if (targetStr === festStr) {
        return {
          requiredHours: adj.festivalDayRequiredHours,
          festivalAdjustmentId: adj.id,
          adjustmentType: 'FESTIVAL_DAY',
        };
      }
      if (targetStr === nextStr) {
        return {
          requiredHours: adj.nextDayRequiredHours,
          festivalAdjustmentId: adj.id,
          adjustmentType: 'NEXT_WORKING_DAY',
        };
      }
    }

    return {
      requiredHours: defaultShiftHours,
      festivalAdjustmentId: null,
      adjustmentType: null,
    };
  }

  async requestAttendanceCorrection(
    attendanceId: string,
    reason: string,
    checkIn?: string,
    checkOut?: string,
  ) {
    const existing = await this.prisma.attendance.findUnique({ where: { id: attendanceId } });
    if (!existing) throw new NotFoundException('Attendance record not found');

    return this.prisma.attendance.update({
      where: { id: attendanceId },
      data: {
        correctionRequested: true,
        correctionReason: reason,
        ...(checkIn !== undefined && { checkIn }),
        ...(checkOut !== undefined && { checkOut }),
      },
    });
  }

  async approveAttendanceCorrection(
    attendanceId: string,
    approvedBy: string,
    checkIn?: string,
    checkOut?: string,
  ) {
    const existing = await this.prisma.attendance.findUnique({ where: { id: attendanceId } });
    if (!existing) throw new NotFoundException('Attendance record not found');

    const settings = await this.hrSettingsService.getSettings();
    const assignment = await this.prisma.employeeShiftAssignment.findFirst({
      where: { staffId: existing.staffId, isCurrent: true },
      include: { shift: true },
    });

    const shift = assignment?.shift;
    const reqInfo = await this.getRequiredHoursForDate(
      existing.staffId,
      existing.date,
      shift?.totalWorkingHours ?? settings.regularShiftHours,
    );

    const evalResult = this.evaluatePunch({
      checkIn: checkIn ?? existing.checkIn,
      checkOut: checkOut ?? existing.checkOut,
      shiftStartTime: shift?.startTime ?? '09:00',
      shiftEndTime: shift?.endTime ?? '17:00',
      breakDurationMinutes: shift?.breakDuration ?? 0,
      isNightShift: shift?.isNightShift ?? false,
      requiredHours: reqInfo.requiredHours,
      graceAllowanceMinutes: settings.gracePeriodMinutes,
    });

    const updated = await this.prisma.attendance.update({
      where: { id: attendanceId },
      data: {
        checkIn: checkIn ?? existing.checkIn,
        checkOut: checkOut ?? existing.checkOut,
        workingHours: evalResult.actualWorkingHours,
        requiredHours: evalResult.requiredHours,
        lateMinutes: evalResult.lateMinutes,
        earlyMinutes: evalResult.earlyDepartureMinutes,
        graceUsedMinutes: evalResult.qualifyingDeviationMinutes,
        isLate: evalResult.isLate,
        isEarlyOut: evalResult.isEarlyOut,
        correctionRequested: false,
        correctionApprovedBy: approvedBy,
        correctionApprovedAt: new Date(),
      },
    });

    const month = this.formatDateInTimezone(existing.date, settings.timezone).slice(0, 7);
    await this.prisma.salaryCalculationLog.create({
      data: {
        staffId: existing.staffId,
        month,
        action: 'CORRECTION',
        policyType: 'ATTENDANCE',
        details: {
          attendanceId,
          checkIn: updated.checkIn,
          checkOut: updated.checkOut,
          workingHours: updated.workingHours,
          reason: existing.correctionReason,
        },
        performedBy: approvedBy,
      },
    });

    return updated;
  }
}
