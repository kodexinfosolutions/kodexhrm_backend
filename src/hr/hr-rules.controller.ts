import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { Permissions } from '../auth/permissions.decorator';
import { Permission } from '../auth/permission.enum';
import { HrSettingsService } from './services/hr-settings.service';
import { AttendanceCalculationService } from './services/attendance-calculation.service';
import { OvertimeCalculationService } from './services/overtime-calculation.service';
import { FestivalAdjustmentService } from './services/festival-adjustment.service';
import { HolidayService } from './services/holiday.service';
import { SalaryCalculationService } from './services/salary-calculation.service';
import { PrismaService } from '../prisma/prisma.service';
import { OvertimeStatus, OvertimeType } from '@prisma/client';
import {
  CalculateSalaryDto,
  CreateFestivalAdjustmentDto,
  CreateHolidayDto,
  CreateOvertimeDto,
  RejectOvertimeDto,
  RequestAttendanceCorrectionDto,
  ToggleSpecialSundayOtDto,
  UpdateHolidayDto,
  UpdateHrSettingsDto,
} from './dto/hr-rules.dto';

@Controller('hr/rules')
export class HrRulesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly hrSettingsService: HrSettingsService,
    private readonly attendanceCalcService: AttendanceCalculationService,
    private readonly overtimeCalcService: OvertimeCalculationService,
    private readonly festivalAdjustmentService: FestivalAdjustmentService,
    private readonly holidayService: HolidayService,
    private readonly salaryCalcService: SalaryCalculationService,
  ) {}

  // ─── HR SETTINGS & SPECIAL POLICIES ──────────────────────
  @Get('settings')
  @Permissions(Permission.HR_DASHBOARD)
  getSettings() {
    return this.hrSettingsService.getSettings();
  }

  @Put('settings')
  @Permissions(Permission.SETTINGS_UPDATE)
  updateSettings(@Body() dto: UpdateHrSettingsDto, @Req() req: any) {
    return this.hrSettingsService.updateSettings(dto, req.user?.email);
  }

  @Get('employee-policies')
  @Permissions(Permission.HR_DASHBOARD)
  getEmployeePolicies() {
    return this.hrSettingsService.getEmployeePolicies();
  }

  @Put('special-policy/:staffId/sunday-ot')
  @Permissions(Permission.SETTINGS_UPDATE)
  toggleSpecialSundayOt(
    @Param('staffId') staffId: string,
    @Body() dto: ToggleSpecialSundayOtDto,
    @Req() req: any,
  ) {
    return this.hrSettingsService.setSpecialEmployeeSundayOt(
      staffId,
      dto.sundayOtExplicitlyEnabled,
      req.user?.email,
    );
  }

  // ─── HOLIDAYS ────────────────────────────────────────────
  @Get('holidays')
  @Permissions(Permission.HR_DASHBOARD)
  listHolidays(@Query('month') month?: string) {
    return this.holidayService.listHolidays(month);
  }

  @Post('holidays')
  @Permissions(Permission.SETTINGS_UPDATE)
  createHoliday(@Body() dto: CreateHolidayDto) {
    return this.holidayService.createHoliday(dto);
  }

  @Put('holidays/:id')
  @Permissions(Permission.SETTINGS_UPDATE)
  updateHoliday(@Param('id') id: string, @Body() dto: UpdateHolidayDto) {
    return this.holidayService.updateHoliday(id, dto);
  }

  @Delete('holidays/:id')
  @Permissions(Permission.SETTINGS_UPDATE)
  deleteHoliday(@Param('id') id: string) {
    return this.holidayService.deleteHoliday(id);
  }

  // ─── FESTIVAL EARLY DEPARTURE ADJUSTMENTS ────────────────
  @Get('festival-adjustments')
  @Permissions(Permission.HR_ATTENDANCE_READ)
  listFestivalAdjustments() {
    return this.festivalAdjustmentService.listAdjustments();
  }

  @Post('festival-adjustments')
  @Permissions(Permission.HR_ATTENDANCE_MANAGE)
  createFestivalAdjustment(
    @Body() dto: CreateFestivalAdjustmentDto,
    @Req() req: any,
  ) {
    return this.festivalAdjustmentService.createAdjustment(dto, req.user?.email);
  }

  // ─── OVERTIME MANAGEMENT ─────────────────────────────────
  @Get('overtime')
  @Permissions(Permission.HR_PAYROLL_READ)
  listOvertime(
    @Query('month') month?: string,
    @Query('staffId') staffId?: string,
    @Query('type') type?: OvertimeType,
    @Query('status') status?: OvertimeStatus,
  ) {
    return this.overtimeCalcService.listOvertimeRecords({ month, staffId, type, status });
  }

  @Post('overtime/sync-essl')
  @Permissions(Permission.HR_ESSL_MANAGE)
  syncOvertimeFromESSL(
    @Query('month') month?: string,
    @Query('staffId') staffId?: string,
  ) {
    return this.overtimeCalcService.syncFromESSL(month, staffId);
  }

  @Post('overtime')
  @Permissions(Permission.HR_PAYROLL_MANAGE)
  async createOvertime(@Body() dto: CreateOvertimeDto, @Req() req: any) {
    const adminSetting = await this.prisma.appSetting.findUnique({
      where: { key: 'admin.settings' },
    });
    const rawSettings = (adminSetting?.value as Record<string, any>) || {};
    if (rawSettings.enableManualOvertimeEntry !== true) {
      throw new ForbiddenException(
        'Manual overtime entry is disabled in Admin Settings. Enable it there to add manual overtime.',
      );
    }

    return this.overtimeCalcService.createOvertimeRecord({
      ...dto,
      approvedBy: dto.autoApprove ? req.user?.email : undefined,
    });
  }

  @Put('overtime/:id/approve')
  @Permissions(Permission.HR_PAYROLL_APPROVE)
  approveOvertime(@Param('id') id: string, @Req() req: any) {
    return this.overtimeCalcService.approveOvertime(id, req.user?.email);
  }

  @Put('overtime/:id/reject')
  @Permissions(Permission.HR_PAYROLL_APPROVE)
  rejectOvertime(
    @Param('id') id: string,
    @Body() dto: RejectOvertimeDto,
    @Req() req: any,
  ) {
    return this.overtimeCalcService.rejectOvertime(id, dto.reason, req.user?.email);
  }

  // ─── ATTENDANCE CORRECTIONS ──────────────────────────────
  @Post('attendance/:id/correction')
  @Permissions(Permission.HR_ATTENDANCE_MANAGE)
  requestCorrection(
    @Param('id') id: string,
    @Body() dto: RequestAttendanceCorrectionDto,
  ) {
    return this.attendanceCalcService.requestAttendanceCorrection(
      id,
      dto.reason,
      dto.checkIn,
      dto.checkOut,
    );
  }

  @Put('attendance/:id/approve-correction')
  @Permissions(Permission.SETTINGS_UPDATE)
  approveCorrection(
    @Param('id') id: string,
    @Body() dto: Partial<RequestAttendanceCorrectionDto>,
    @Req() req: any,
  ) {
    return this.attendanceCalcService.approveAttendanceCorrection(
      id,
      req.user?.email || 'admin',
      dto.checkIn,
      dto.checkOut,
    );
  }

  // ─── SALARY CALCULATION & AUDIT LOGS ─────────────────────
  @Post('salary-calculation/calculate')
  @Permissions(Permission.HR_PAYROLL_MANAGE)
  calculateSalary(@Body() dto: CalculateSalaryDto, @Req() req: any) {
    return this.salaryCalcService.calculateForEmployee(
      dto.staffId,
      dto.month,
      req.user?.email,
    );
  }

  @Get('salary-calculation/logs')
  @Permissions(Permission.HR_PAYROLL_READ)
  getCalculationLogs(
    @Query('month') month?: string,
    @Query('staffId') staffId?: string,
  ) {
    return this.salaryCalcService.getCalculationLogs(month, staffId);
  }

  @Get('salary-calculation/:staffId/:month')
  @Permissions(Permission.HR_PAYROLL_READ)
  getOrCalculateSalary(
    @Param('staffId') staffId: string,
    @Param('month') month: string,
    @Req() req: any,
  ) {
    return this.salaryCalcService.calculateForEmployee(
      staffId,
      month,
      req.user?.email,
    );
  }

  // ─── HR DASHBOARD KPI METRICS ────────────────────────────
  @Get('dashboard-metrics')
  @Permissions(Permission.HR_DASHBOARD)
  async getDashboardMetrics(@Query('month') month?: string) {
    const settings = await this.hrSettingsService.getSettings();
    const todayStr = this.attendanceCalcService.formatDateInTimezone(
      new Date(),
      settings.timezone,
    );
    const activeMonth = month || todayStr.slice(0, 7);
    const todayDate = new Date(todayStr);

    const [totalEmployees, todayAttendance, overtimeRecords, monthAttendances] =
      await Promise.all([
        this.prisma.staff.count({ where: { isActive: true } }),
        this.prisma.attendance.findMany({ where: { date: todayDate } }),
        this.prisma.overtimeRecord.findMany({
          where: { month: activeMonth, status: { in: [OvertimeStatus.APPROVED, OvertimeStatus.PAID] } },
        }),
        this.prisma.attendance.findMany({
          where: {
            date: {
              gte: new Date(`${activeMonth}-01`),
              lt: new Date(
                Number(activeMonth.slice(0, 4)),
                Number(activeMonth.slice(5, 7)),
                1,
              ),
            },
          },
        }),
      ]);

    const presentToday = todayAttendance.filter(
      (a) => a.status === 'PRESENT' || a.status === 'LATE' || a.status === 'HALF_DAY',
    ).length;
    const absentToday = todayAttendance.filter((a) => a.status === 'ABSENT').length;
    const employeesOnLeave = todayAttendance.filter((a) => a.status === 'ON_LEAVE').length;
    const lateArrivals = todayAttendance.filter((a) => a.isLate).length;

    const otStaffSet = new Set(overtimeRecords.map((o) => o.staffId));
    const totalOvertimeHours = Number(
      overtimeRecords.reduce((s, o) => s + (o.payableHours || 0), 0).toFixed(2),
    );
    const totalOvertimeAmount = Math.round(
      overtimeRecords.reduce((s, o) => s + (o.amount || 0), 0),
    );

    const deviationByStaff = new Map<string, number>();
    for (const att of monthAttendances) {
      const prev = deviationByStaff.get(att.staffId) || 0;
      deviationByStaff.set(
        att.staffId,
        prev + (att.lateMinutes || 0) + (att.earlyMinutes || 0),
      );
    }

    let graceBonusEligibleEmployees = 0;
    for (const [, totalDev] of deviationByStaff.entries()) {
      if (totalDev <= settings.gracePeriodMinutes) {
        graceBonusEligibleEmployees += 1;
      }
    }

    return {
      month: activeMonth,
      date: todayStr,
      totalEmployees,
      presentToday,
      absentToday,
      employeesOnLeave,
      lateArrivals,
      overtimeEmployees: otStaffSet.size,
      graceBonusEligibleEmployees,
      totalOvertimeHours,
      totalOvertimeAmount,
    };
  }
}
