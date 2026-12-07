import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { HolidayType, OvertimeType } from '@prisma/client';

export class UpdateHrSettingsDto {
  @IsOptional() @IsInt() @Min(0) gracePeriodMinutes?: number;
  @IsOptional() @IsNumber() @Min(0) graceBonusAmount?: number;
  @IsOptional() @IsNumber() @Min(1) regularShiftHours?: number;
  @IsOptional() @IsBoolean() regularOvertimeEnabled?: boolean;
  @IsOptional() @IsNumber() @Min(0) regularOvertimeRateMultiplier?: number;
  @IsOptional() @IsNumber() @Min(0) sundayOtThresholdHours?: number;
  @IsOptional() @IsNumber() @Min(0) sundayOtPayableHours?: number;
  @IsOptional() @IsString() sundayOtExtraHoursPolicy?: 'CAP_AT_PAYABLE' | 'ADD_EXTRA' | 'CAP_AT_MAX';
  @IsOptional() @IsNumber() @Min(0) sundayOtMaxPayableHours?: number | null;
  @IsOptional() @IsBoolean() festivalCarryForwardEnabled?: boolean;
  @IsOptional() @IsNumber() @Min(0) holidayOtMultiplier?: number;
  @IsOptional() @IsBoolean() paidHolidayRegularPay?: boolean;
  @IsOptional() @IsString() timezone?: string;
  @IsOptional() @IsInt() @Min(1) workingDaysPerMonth?: number;
  @IsOptional() @IsArray() @IsString({ each: true }) specialEmployeeIds?: string[];
}

export class CreateHolidayDto {
  @IsNotEmpty() @IsString() name: string;
  @IsNotEmpty() @IsDateString() date: string;
  @IsOptional() @IsEnum(HolidayType) type?: HolidayType;
  @IsOptional() @IsBoolean() isPaid?: boolean;
  @IsOptional() @IsBoolean() isOptionalWorking?: boolean;
  @IsOptional() @IsBoolean() allowOvertime?: boolean;
  @IsOptional() @IsNumber() @Min(0) overtimeMultiplier?: number;
  @IsOptional() @IsString() description?: string;
}

export class UpdateHolidayDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsDateString() date?: string;
  @IsOptional() @IsEnum(HolidayType) type?: HolidayType;
  @IsOptional() @IsBoolean() isPaid?: boolean;
  @IsOptional() @IsBoolean() isOptionalWorking?: boolean;
  @IsOptional() @IsBoolean() allowOvertime?: boolean;
  @IsOptional() @IsNumber() @Min(0) overtimeMultiplier?: number;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class CreateFestivalAdjustmentDto {
  @IsNotEmpty() @IsString() festivalName: string;
  @IsNotEmpty() @IsDateString() festivalDate: string;
  @IsNotEmpty() @IsDateString() nextWorkingDate: string;
  @IsOptional() @IsNumber() @Min(1) normalHours?: number;
  @IsOptional() @IsNumber() @Min(0.5) earlyDepartureHours?: number;
  @IsOptional() @IsBoolean() appliesToAll?: boolean;
  @IsOptional() @IsString() department?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) staffIds?: string[];
  @IsOptional() @IsString() notes?: string;
}

export class CreateOvertimeDto {
  @IsNotEmpty() @IsString() staffId: string;
  @IsNotEmpty() @IsDateString() date: string;
  @IsNotEmpty() @IsEnum(OvertimeType) type: OvertimeType;
  @IsNotEmpty() @IsNumber() @Min(0.25) actualHours: number;
  @IsOptional() @IsNumber() @Min(0) hourlyRate?: number;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsBoolean() autoApprove?: boolean;
}

export class RejectOvertimeDto {
  @IsNotEmpty() @IsString() reason: string;
}

export class RequestAttendanceCorrectionDto {
  @IsNotEmpty() @IsString() reason: string;
  @IsOptional() @IsString() checkIn?: string;
  @IsOptional() @IsString() checkOut?: string;
}

export class CalculateSalaryDto {
  @IsNotEmpty() @IsString() staffId: string;
  @IsNotEmpty() @IsString() month: string;
}

export class ToggleSpecialSundayOtDto {
  @IsNotEmpty() @IsBoolean() sundayOtExplicitlyEnabled: boolean;
}
