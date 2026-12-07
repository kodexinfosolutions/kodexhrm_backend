import { AttendanceCalculationService } from '../attendance-calculation.service';
import { OvertimeCalculationService } from '../overtime-calculation.service';
import { SalaryCalculationService } from '../salary-calculation.service';
import { DEFAULT_HR_SETTINGS, HrSettingsService } from '../hr-settings.service';
import { FestivalAdjustmentService } from '../festival-adjustment.service';
import { BadRequestException } from '@nestjs/common';

describe('HR Rules — Attendance, Grace, Overtime, Festival, Sunday & Special Policy', () => {
  const mockPrisma: any = {
    hrSetting: { findUnique: jest.fn(), create: jest.fn(), upsert: jest.fn() },
    staff: { count: jest.fn(), findMany: jest.fn(), findUnique: jest.fn() },
    salaryPolicy: { upsert: jest.fn() },
    employeeSalaryPolicy: { updateMany: jest.fn(), upsert: jest.fn(), findUnique: jest.fn() },
    festivalAdjustment: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
    festivalAdjustmentEmployee: { createMany: jest.fn(), update: jest.fn(), findFirst: jest.fn() },
    overtimeRecord: { findUnique: jest.fn(), upsert: jest.fn() },
    attendance: { updateMany: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
    salaryCalculationLog: { create: jest.fn() },
    $transaction: jest.fn(async (cb: any) => cb(mockPrisma)),
  };

  let hrSettingsService: HrSettingsService;
  let attendanceCalcService: AttendanceCalculationService;
  let overtimeCalcService: OvertimeCalculationService;
  let salaryCalcService: SalaryCalculationService;
  let festivalService: FestivalAdjustmentService;

  beforeEach(() => {
    jest.clearAllMocks();
    hrSettingsService = new HrSettingsService(mockPrisma);
    attendanceCalcService = new AttendanceCalculationService(mockPrisma, hrSettingsService);
    overtimeCalcService = new OvertimeCalculationService(mockPrisma, hrSettingsService);
    salaryCalcService = new SalaryCalculationService(
      mockPrisma,
      hrSettingsService,
      attendanceCalcService,
      overtimeCalcService,
    );
    festivalService = new FestivalAdjustmentService(mockPrisma);
  });

  describe('1. Grace Period & Rs 500 Bonus', () => {
    it.each([
      [30, true, 500],
      [45, true, 500],
      [60, true, 500],
      [61, false, 0],
      [90, false, 0],
    ])(
      'deviation %i minutes -> eligible=%s, bonus=Rs %i',
      (deviation, expectedEligible, expectedBonus) => {
        const res = attendanceCalcService.evaluateMonthlyGraceBonus(deviation, 60, 500);
        expect(res.eligible).toBe(expectedEligible);
        expect(res.bonusAmount).toBe(expectedBonus);
      },
    );
  });

  describe('2. Overnight Shifts, Decimal Hours & Missing Punches', () => {
    it('evaluates overnight shift 22:00 -> 06:00 with 0 break as 8 hours', () => {
      const res = attendanceCalcService.evaluatePunch({
        checkIn: '22:00',
        checkOut: '06:00',
        shiftStartTime: '22:00',
        shiftEndTime: '06:00',
        breakDurationMinutes: 0,
        isNightShift: true,
      });
      expect(res.actualWorkingHours).toBe(8);
      expect(res.lateMinutes).toBe(0);
      expect(res.missingPunch).toBe(false);
    });

    it('supports decimal working hours (6.5 hours) and missing punch flag', () => {
      const decimal = attendanceCalcService.evaluatePunch({
        checkIn: '09:00',
        checkOut: '15:30',
        shiftStartTime: '09:00',
        shiftEndTime: '17:00',
        breakDurationMinutes: 0,
      });
      expect(decimal.actualWorkingHours).toBe(6.5);

      const missing = attendanceCalcService.evaluatePunch({
        checkIn: '09:15',
        checkOut: null,
        shiftStartTime: '09:00',
        shiftEndTime: '17:00',
      });
      expect(missing.missingPunch).toBe(true);
      expect(missing.actualWorkingHours).toBe(0);
      expect(missing.lateMinutes).toBe(15);
    });
  });

  describe('3. Sunday Overtime Threshold (7h -> 8h)', () => {
    it.each([
      [5, 5],
      [5.5, 5.5],
      [6, 6],
      [6.5, 6.5],
      [7, 8],
      [9, 10], // 8 + (9 - 7) under ADD_EXTRA policy
    ])('Sunday actual %s hours -> payable %s hours', (actual, expectedPayable) => {
      const payable = overtimeCalcService.calculateSundayOvertimeHours({
        actualHours: actual,
        thresholdHours: 7,
        payableAtThresholdHours: 8,
        extraHoursPolicy: 'ADD_EXTRA',
      });
      expect(payable).toBe(expectedPayable);
    });

    it('respects CAP_AT_PAYABLE when > 7 hours worked', () => {
      const payable = overtimeCalcService.calculateSundayOvertimeHours({
        actualHours: 9,
        thresholdHours: 7,
        payableAtThresholdHours: 8,
        extraHoursPolicy: 'CAP_AT_PAYABLE',
      });
      expect(payable).toBe(8);
    });
  });

  describe('4. Separate Regular OT vs Grace + Festival Carry-Forward + Holidays', () => {
    it('keeps 8h regular + 2h OT independent of 30m late arrival and awards Rs 500 grace bonus', () => {
      // Sample employee: Rs 20,800/month / 26 days = Rs 800/day = Rs 100/hr
      const output = salaryCalcService.calculatePureMonthlySalary({
        staffId: 's1',
        employeeId: 'EMP001',
        monthlyBasicSalary: 10400,
        monthlyGrossSalary: 20800,
        workingDaysPerMonth: 26,
        regularShiftHours: 8,
        isSpecial8hCapEmployee: false,
        specialSundayOtEnabled: false,
        settings: { ...DEFAULT_HR_SETTINGS },
        dailyRecords: [
          {
            date: '2026-11-02',
            status: 'LATE',
            actualWorkedHours: 8,
            requiredHours: 8,
            qualifyingDeviationMinutes: 30,
            isSunday: false,
            isPaidHoliday: false,
            isPaidLeave: false,
            isUnpaidLeave: false,
            approvedRegularOtHours: 2,
          },
          {
            date: '2026-11-08',
            status: 'PRESENT',
            actualWorkedHours: 7,
            requiredHours: 0,
            qualifyingDeviationMinutes: 0,
            isSunday: true,
            isPaidHoliday: false,
            isPaidLeave: false,
            isUnpaidLeave: false,
            approvedRegularOtHours: 0,
            approvedSundayOtHours: 7,
          },
          {
            date: '2026-11-10',
            status: 'HOLIDAY',
            actualWorkedHours: 8,
            requiredHours: 8,
            qualifyingDeviationMinutes: 0,
            isSunday: false,
            isPaidHoliday: true,
            isPaidLeave: false,
            isUnpaidLeave: false,
            approvedRegularOtHours: 0,
          },
        ],
      });

      expect(output.perDaySalary).toBe(800);
      expect(output.perHourSalary).toBe(100);
      // Day 1 (8h) + Paid Holiday (8h) = 16h -> Rs 1,600
      expect(output.totalRegularHours).toBe(16);
      expect(output.regularSalary).toBe(1600);
      // Grace: 30m <= 60m -> Rs 500
      expect(output.graceBonusEligible).toBe(true);
      expect(output.graceBonus).toBe(500);
      // Regular OT: 2h * Rs 100 = Rs 200 (not reduced by 30m late)
      expect(output.regularOvertimeHours).toBe(2);
      expect(output.regularOvertimeAmount).toBe(200);
      // Sunday OT: 7h worked -> 8h * Rs 100 = Rs 800
      expect(output.sundayOvertimeHours).toBe(8);
      expect(output.sundayOvertimeAmount).toBe(800);
      expect(output.totalSalary).toBe(3100);
    });

    it('includes Karthigai Deepam 7h + 9h festival carry-forward in regular pay without OT', () => {
      const output = salaryCalcService.calculatePureMonthlySalary({
        staffId: 's2',
        employeeId: 'EMP002',
        monthlyBasicSalary: 10400,
        monthlyGrossSalary: 20800,
        workingDaysPerMonth: 26,
        regularShiftHours: 8,
        isSpecial8hCapEmployee: false,
        specialSundayOtEnabled: false,
        settings: { ...DEFAULT_HR_SETTINGS },
        dailyRecords: [
          {
            date: '2026-11-24',
            status: 'PRESENT',
            actualWorkedHours: 7,
            requiredHours: 7,
            qualifyingDeviationMinutes: 0,
            isSunday: false,
            isPaidHoliday: false,
            isPaidLeave: false,
            isUnpaidLeave: false,
            approvedRegularOtHours: 0,
            isFestivalAdjustedDay: true,
          },
          {
            date: '2026-11-25',
            status: 'PRESENT',
            actualWorkedHours: 9,
            requiredHours: 9,
            qualifyingDeviationMinutes: 0,
            isSunday: false,
            isPaidHoliday: false,
            isPaidLeave: false,
            isUnpaidLeave: false,
            approvedRegularOtHours: 0,
            isFestivalAdjustedDay: true,
          },
        ],
      });

      expect(output.totalRegularHours).toBe(16);
      expect(output.regularSalary).toBe(1600);
      expect(output.regularOvertimeHours).toBe(0);
      expect(output.festivalAdjustmentHours).toBe(1);
    });
  });

  describe('5. Special 4-Employee 8-Hour Cap Policy', () => {
    it.each([
      [5, 5],
      [6, 6],
      [7, 7],
      [8, 8],
      [9, 8],
      [10, 8],
    ])('Special employee actual %ih -> payable %ih (no OT, no grace bonus)', (actual, expected) => {
      const output = salaryCalcService.calculatePureMonthlySalary({
        staffId: 'sp1',
        employeeId: 'ADMIN01',
        monthlyBasicSalary: 10400,
        monthlyGrossSalary: 20800,
        workingDaysPerMonth: 26,
        regularShiftHours: 8,
        isSpecial8hCapEmployee: true,
        specialSundayOtEnabled: false,
        settings: { ...DEFAULT_HR_SETTINGS },
        dailyRecords: [
          {
            date: '2026-11-05',
            status: 'PRESENT',
            actualWorkedHours: actual,
            requiredHours: 8,
            qualifyingDeviationMinutes: 20,
            isSunday: false,
            isPaidHoliday: false,
            isPaidLeave: false,
            isUnpaidLeave: false,
            approvedRegularOtHours: 2, // ignored for special employees
          },
          {
            date: '2026-11-08',
            status: 'PRESENT',
            actualWorkedHours: 7,
            requiredHours: 0,
            qualifyingDeviationMinutes: 0,
            isSunday: true,
            isPaidHoliday: false,
            isPaidLeave: false,
            isUnpaidLeave: false,
            approvedRegularOtHours: 0,
            approvedSundayOtHours: 7, // ignored unless explicitly enabled
          },
        ],
      });

      expect(output.policyApplied).toBe('SPECIAL_8H_CAP');
      expect(output.totalRegularHours).toBe(expected);
      expect(output.regularOvertimeAmount).toBe(0);
      expect(output.sundayOvertimeAmount).toBe(0);
      expect(output.graceBonus).toBe(0);
    });

    it('rejects assigning more than 4 special employees in HrSettings', async () => {
      mockPrisma.hrSetting.findUnique.mockResolvedValue({
        ...DEFAULT_HR_SETTINGS,
        id: '1',
      });

      await expect(
        hrSettingsService.updateSettings({
          specialEmployeeIds: ['E1', 'E2', 'E3', 'E4', 'E5'],
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('6. Idempotency & Duplicate Payment Prevention', () => {
    it('prevents applying the same festival adjustment twice', async () => {
      mockPrisma.festivalAdjustment.findUnique.mockResolvedValue({
        id: 'fest-1',
        festivalName: 'Karthigai Deepam',
        isApplied: true,
        employees: [],
      });

      const res: any = await festivalService.applyAdjustment('fest-1', 'admin@hr.com');
      expect(res.alreadyApplied).toBe(true);
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('prevents duplicate payment for already paid overtime record', async () => {
      mockPrisma.staff.findUnique.mockResolvedValue({ id: 's1', salary: 20800 });
      mockPrisma.hrSetting.findUnique.mockResolvedValue({ ...DEFAULT_HR_SETTINGS, id: '1' });
      mockPrisma.overtimeRecord.findUnique.mockResolvedValue({ id: 'ot-1', isPaid: true });

      await expect(
        overtimeCalcService.createOvertimeRecord({
          staffId: 's1',
          date: '2026-11-10',
          type: 'REGULAR',
          actualHours: 2,
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
