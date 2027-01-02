import { Module } from '@nestjs/common';
import { HrController } from './hr.controller';
import { HrRulesController } from './hr-rules.controller';
import { HrService } from './hr.service';
import { PrismaService } from '../prisma/prisma.service';
import { ShiftModule } from '../shift/shift.module';
import { HrSettingsService } from './services/hr-settings.service';
import { AttendanceCalculationService } from './services/attendance-calculation.service';
import { OvertimeCalculationService } from './services/overtime-calculation.service';
import { FestivalAdjustmentService } from './services/festival-adjustment.service';
import { HolidayService } from './services/holiday.service';
import { SalaryCalculationService } from './services/salary-calculation.service';
import { PayrollCalculationService } from './services/payroll-calculation.service';

@Module({
  imports: [ShiftModule],
  controllers: [HrController, HrRulesController],
  providers: [
    HrService,
    PrismaService,
    HrSettingsService,
    AttendanceCalculationService,
    OvertimeCalculationService,
    FestivalAdjustmentService,
    HolidayService,
    SalaryCalculationService,
    PayrollCalculationService,
  ],
  exports: [
    HrService,
    HrSettingsService,
    AttendanceCalculationService,
    OvertimeCalculationService,
    FestivalAdjustmentService,
    HolidayService,
    SalaryCalculationService,
    PayrollCalculationService,
  ],
})
export class HrModule {}
