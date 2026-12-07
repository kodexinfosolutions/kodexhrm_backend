import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { SalaryPolicyType } from '@prisma/client';

export interface HrSettingsConfig {
  id?: string;
  key: string;
  gracePeriodMinutes: number;
  graceBonusAmount: number;
  regularShiftHours: number;
  regularOvertimeEnabled: boolean;
  regularOvertimeRateMultiplier: number;
  sundayOtThresholdHours: number;
  sundayOtPayableHours: number;
  sundayOtExtraHoursPolicy: 'CAP_AT_PAYABLE' | 'ADD_EXTRA' | 'CAP_AT_MAX';
  sundayOtMaxPayableHours: number | null;
  festivalCarryForwardEnabled: boolean;
  holidayOtMultiplier: number;
  paidHolidayRegularPay: boolean;
  timezone: string;
  workingDaysPerMonth: number;
  specialEmployeeIds: string[];
}

export const DEFAULT_HR_SETTINGS: HrSettingsConfig = {
  key: 'DEFAULT',
  gracePeriodMinutes: 60,
  graceBonusAmount: 500,
  regularShiftHours: 8,
  regularOvertimeEnabled: true,
  regularOvertimeRateMultiplier: 1,
  sundayOtThresholdHours: 7,
  sundayOtPayableHours: 8,
  sundayOtExtraHoursPolicy: 'ADD_EXTRA',
  sundayOtMaxPayableHours: null,
  festivalCarryForwardEnabled: true,
  holidayOtMultiplier: 1,
  paidHolidayRegularPay: true,
  timezone: 'Asia/Kolkata',
  workingDaysPerMonth: 26,
  specialEmployeeIds: [],
};

@Injectable()
export class HrSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getSettings(): Promise<HrSettingsConfig> {
    const existing = await this.prisma.hrSetting.findUnique({
      where: { key: 'DEFAULT' },
    });

    if (!existing) {
      const created = await this.prisma.hrSetting.create({
        data: {
          key: 'DEFAULT',
          gracePeriodMinutes: DEFAULT_HR_SETTINGS.gracePeriodMinutes,
          graceBonusAmount: DEFAULT_HR_SETTINGS.graceBonusAmount,
          regularShiftHours: DEFAULT_HR_SETTINGS.regularShiftHours,
          regularOvertimeEnabled: DEFAULT_HR_SETTINGS.regularOvertimeEnabled,
          regularOvertimeRateMultiplier: DEFAULT_HR_SETTINGS.regularOvertimeRateMultiplier,
          sundayOtThresholdHours: DEFAULT_HR_SETTINGS.sundayOtThresholdHours,
          sundayOtPayableHours: DEFAULT_HR_SETTINGS.sundayOtPayableHours,
          sundayOtExtraHoursPolicy: DEFAULT_HR_SETTINGS.sundayOtExtraHoursPolicy,
          sundayOtMaxPayableHours: DEFAULT_HR_SETTINGS.sundayOtMaxPayableHours,
          festivalCarryForwardEnabled: DEFAULT_HR_SETTINGS.festivalCarryForwardEnabled,
          holidayOtMultiplier: DEFAULT_HR_SETTINGS.holidayOtMultiplier,
          paidHolidayRegularPay: DEFAULT_HR_SETTINGS.paidHolidayRegularPay,
          timezone: DEFAULT_HR_SETTINGS.timezone,
          workingDaysPerMonth: DEFAULT_HR_SETTINGS.workingDaysPerMonth,
          specialEmployeeIds: [],
        },
      });
      return this.mapRecord(created);
    }

    return this.mapRecord(existing);
  }

  async updateSettings(
    dto: Partial<HrSettingsConfig>,
    updatedBy?: string,
  ): Promise<HrSettingsConfig> {
    const current = await this.getSettings();

    let specialIds = current.specialEmployeeIds;
    if (dto.specialEmployeeIds !== undefined) {
      if (!Array.isArray(dto.specialEmployeeIds)) {
        throw new BadRequestException('specialEmployeeIds must be an array');
      }
      const uniqueIds = Array.from(
        new Set(dto.specialEmployeeIds.map((id) => String(id).trim()).filter(Boolean)),
      );
      if (uniqueIds.length > 4) {
        throw new BadRequestException(
          'Special 8-hour cap policy can only be assigned to at most 4 specific employees',
        );
      }

      if (uniqueIds.length > 0) {
        const staffCount = await this.prisma.staff.count({
          where: {
            OR: [{ id: { in: uniqueIds } }, { employeeId: { in: uniqueIds } }],
          },
        });
        if (staffCount !== uniqueIds.length) {
          throw new BadRequestException(
            'One or more selected special employee IDs do not exist',
          );
        }
      }
      specialIds = uniqueIds;
    }

    const updated = await this.prisma.hrSetting.upsert({
      where: { key: 'DEFAULT' },
      update: {
        ...(dto.gracePeriodMinutes !== undefined && { gracePeriodMinutes: dto.gracePeriodMinutes }),
        ...(dto.graceBonusAmount !== undefined && { graceBonusAmount: dto.graceBonusAmount }),
        ...(dto.regularShiftHours !== undefined && { regularShiftHours: dto.regularShiftHours }),
        ...(dto.regularOvertimeEnabled !== undefined && { regularOvertimeEnabled: dto.regularOvertimeEnabled }),
        ...(dto.regularOvertimeRateMultiplier !== undefined && { regularOvertimeRateMultiplier: dto.regularOvertimeRateMultiplier }),
        ...(dto.sundayOtThresholdHours !== undefined && { sundayOtThresholdHours: dto.sundayOtThresholdHours }),
        ...(dto.sundayOtPayableHours !== undefined && { sundayOtPayableHours: dto.sundayOtPayableHours }),
        ...(dto.sundayOtExtraHoursPolicy !== undefined && { sundayOtExtraHoursPolicy: dto.sundayOtExtraHoursPolicy }),
        ...(dto.sundayOtMaxPayableHours !== undefined && { sundayOtMaxPayableHours: dto.sundayOtMaxPayableHours }),
        ...(dto.festivalCarryForwardEnabled !== undefined && { festivalCarryForwardEnabled: dto.festivalCarryForwardEnabled }),
        ...(dto.holidayOtMultiplier !== undefined && { holidayOtMultiplier: dto.holidayOtMultiplier }),
        ...(dto.paidHolidayRegularPay !== undefined && { paidHolidayRegularPay: dto.paidHolidayRegularPay }),
        ...(dto.timezone !== undefined && { timezone: dto.timezone }),
        ...(dto.workingDaysPerMonth !== undefined && { workingDaysPerMonth: dto.workingDaysPerMonth }),
        specialEmployeeIds: specialIds,
        updatedBy,
      },
      create: {
        key: 'DEFAULT',
        gracePeriodMinutes: dto.gracePeriodMinutes ?? DEFAULT_HR_SETTINGS.gracePeriodMinutes,
        graceBonusAmount: dto.graceBonusAmount ?? DEFAULT_HR_SETTINGS.graceBonusAmount,
        regularShiftHours: dto.regularShiftHours ?? DEFAULT_HR_SETTINGS.regularShiftHours,
        regularOvertimeEnabled: dto.regularOvertimeEnabled ?? DEFAULT_HR_SETTINGS.regularOvertimeEnabled,
        regularOvertimeRateMultiplier: dto.regularOvertimeRateMultiplier ?? DEFAULT_HR_SETTINGS.regularOvertimeRateMultiplier,
        sundayOtThresholdHours: dto.sundayOtThresholdHours ?? DEFAULT_HR_SETTINGS.sundayOtThresholdHours,
        sundayOtPayableHours: dto.sundayOtPayableHours ?? DEFAULT_HR_SETTINGS.sundayOtPayableHours,
        sundayOtExtraHoursPolicy: dto.sundayOtExtraHoursPolicy ?? DEFAULT_HR_SETTINGS.sundayOtExtraHoursPolicy,
        sundayOtMaxPayableHours: dto.sundayOtMaxPayableHours ?? DEFAULT_HR_SETTINGS.sundayOtMaxPayableHours,
        festivalCarryForwardEnabled: dto.festivalCarryForwardEnabled ?? DEFAULT_HR_SETTINGS.festivalCarryForwardEnabled,
        holidayOtMultiplier: dto.holidayOtMultiplier ?? DEFAULT_HR_SETTINGS.holidayOtMultiplier,
        paidHolidayRegularPay: dto.paidHolidayRegularPay ?? DEFAULT_HR_SETTINGS.paidHolidayRegularPay,
        timezone: dto.timezone ?? DEFAULT_HR_SETTINGS.timezone,
        workingDaysPerMonth: dto.workingDaysPerMonth ?? DEFAULT_HR_SETTINGS.workingDaysPerMonth,
        specialEmployeeIds: specialIds,
        updatedBy,
      },
    });

    if (dto.specialEmployeeIds !== undefined) {
      await this.syncSpecialEmployeePolicies(specialIds, updatedBy);
    }

    return this.mapRecord(updated);
  }

  async ensureDefaultPolicies() {
    const standard = await this.prisma.salaryPolicy.upsert({
      where: { code: 'STANDARD' },
      update: {},
      create: {
        name: 'Standard Workforce Policy',
        code: 'STANDARD',
        policyType: SalaryPolicyType.STANDARD,
        maxPayableHoursPerDay: null,
        overtimeAllowed: true,
        sundayOtAllowed: true,
        graceBonusAllowed: true,
        description: 'Standard shift, grace bonus, regular OT, Sunday OT, and holiday rules.',
      },
    });

    const special = await this.prisma.salaryPolicy.upsert({
      where: { code: 'SPECIAL_8H_CAP' },
      update: {},
      create: {
        name: 'Special 8-Hour Cap Policy (Max 4 Selected Employees)',
        code: 'SPECIAL_8H_CAP',
        policyType: SalaryPolicyType.SPECIAL_8H_CAP,
        maxPayableHoursPerDay: 8,
        overtimeAllowed: false,
        sundayOtAllowed: false,
        graceBonusAllowed: false,
        description:
          'Pay actual hours up to 8h/day max. No additional overtime. Sunday OT only if explicitly enabled.',
      },
    });

    return { standard, special };
  }

  async syncSpecialEmployeePolicies(employeeIdentifiers: string[], assignedBy?: string) {
    const { special } = await this.ensureDefaultPolicies();

    const matchedStaff = employeeIdentifiers.length
      ? await this.prisma.staff.findMany({
          where: {
            OR: [
              { id: { in: employeeIdentifiers } },
              { employeeId: { in: employeeIdentifiers } },
            ],
          },
          select: { id: true },
        })
      : [];

    const matchedIds = matchedStaff.map((s) => s.id);

    await this.prisma.$transaction(async (tx) => {
      await tx.employeeSalaryPolicy.updateMany({
        where: {
          policyId: special.id,
          staffId: { notIn: matchedIds.length > 0 ? matchedIds : ['__none__'] },
        },
        data: { isActive: false },
      });

      for (const staffId of matchedIds) {
        await tx.employeeSalaryPolicy.upsert({
          where: { staffId_policyId: { staffId, policyId: special.id } },
          update: { isActive: true, assignedBy },
          create: {
            staffId,
            policyId: special.id,
            isActive: true,
            sundayOtExplicitlyEnabled: false,
            assignedBy,
          },
        });
      }
    });
  }

  async setSpecialEmployeeSundayOt(
    staffId: string,
    sundayOtExplicitlyEnabled: boolean,
    assignedBy?: string,
  ) {
    const { special } = await this.ensureDefaultPolicies();
    const existing = await this.prisma.employeeSalaryPolicy.findUnique({
      where: { staffId_policyId: { staffId, policyId: special.id } },
    });
    if (!existing || !existing.isActive) {
      throw new NotFoundException(
        'Staff member is not currently assigned to the Special 8-Hour Cap Policy',
      );
    }

    return this.prisma.employeeSalaryPolicy.update({
      where: { id: existing.id },
      data: { sundayOtExplicitlyEnabled, assignedBy },
    });
  }

  async getEmployeePolicies() {
    await this.ensureDefaultPolicies();
    return this.prisma.employeeSalaryPolicy.findMany({
      where: { isActive: true },
      include: {
        policy: true,
        staff: {
          select: { id: true, employeeId: true, name: true, department: true, designation: true },
        },
      },
    });
  }

  private mapRecord(record: any): HrSettingsConfig {
    return {
      id: record.id,
      key: record.key,
      gracePeriodMinutes: record.gracePeriodMinutes ?? 60,
      graceBonusAmount: record.graceBonusAmount ?? 500,
      regularShiftHours: record.regularShiftHours ?? 8,
      regularOvertimeEnabled: record.regularOvertimeEnabled ?? true,
      regularOvertimeRateMultiplier: record.regularOvertimeRateMultiplier ?? 1,
      sundayOtThresholdHours: record.sundayOtThresholdHours ?? 7,
      sundayOtPayableHours: record.sundayOtPayableHours ?? 8,
      sundayOtExtraHoursPolicy: record.sundayOtExtraHoursPolicy ?? 'ADD_EXTRA',
      sundayOtMaxPayableHours: record.sundayOtMaxPayableHours ?? null,
      festivalCarryForwardEnabled: record.festivalCarryForwardEnabled ?? true,
      holidayOtMultiplier: record.holidayOtMultiplier ?? 1,
      paidHolidayRegularPay: record.paidHolidayRegularPay ?? true,
      timezone: record.timezone ?? 'Asia/Kolkata',
      workingDaysPerMonth: record.workingDaysPerMonth ?? 26,
      specialEmployeeIds: Array.isArray(record.specialEmployeeIds)
        ? record.specialEmployeeIds
        : [],
    };
  }
}
