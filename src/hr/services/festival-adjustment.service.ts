import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class FestivalAdjustmentService {
  constructor(private readonly prisma: PrismaService) {}

  async createAdjustment(
    dto: {
      festivalName: string;
      festivalDate: string;
      nextWorkingDate: string;
      normalHours?: number;
      earlyDepartureHours?: number;
      appliesToAll?: boolean;
      department?: string;
      staffIds?: string[];
      notes?: string;
    },
    createdBy?: string,
  ) {
    const normalHours = dto.normalHours ?? 8;
    const earlyDepartureHours = dto.earlyDepartureHours ?? 1;

    if (earlyDepartureHours <= 0 || earlyDepartureHours >= normalHours) {
      throw new BadRequestException(
        'earlyDepartureHours must be greater than 0 and less than normalHours',
      );
    }

    const festivalDate = new Date(dto.festivalDate);
    const nextWorkingDate = new Date(dto.nextWorkingDate);
    if (nextWorkingDate <= festivalDate) {
      throw new BadRequestException('nextWorkingDate must be after festivalDate');
    }

    const festivalDayRequiredHours = Number((normalHours - earlyDepartureHours).toFixed(2));
    const nextDayRequiredHours = Number((normalHours + earlyDepartureHours).toFixed(2));

    let targetStaffIds: string[] = [];
    if (dto.appliesToAll) {
      const allStaff = await this.prisma.staff.findMany({
        where: { isActive: true },
        select: { id: true },
      });
      targetStaffIds = allStaff.map((s) => s.id);
    } else if (dto.department) {
      const deptStaff = await this.prisma.staff.findMany({
        where: { isActive: true, department: dto.department },
        select: { id: true },
      });
      targetStaffIds = deptStaff.map((s) => s.id);
    } else if (dto.staffIds && dto.staffIds.length > 0) {
      targetStaffIds = Array.from(new Set(dto.staffIds));
    } else {
      throw new BadRequestException(
        'Select affected employees, a department, or enable appliesToAll',
      );
    }

    const adjustment = await this.prisma.$transaction(async (tx) => {
      const created = await tx.festivalAdjustment.create({
        data: {
          festivalName: dto.festivalName.trim(),
          festivalDate,
          nextWorkingDate,
          normalHours,
          earlyDepartureHours,
          festivalDayRequiredHours,
          nextDayRequiredHours,
          appliesToAll: Boolean(dto.appliesToAll),
          department: dto.department,
          createdBy,
          notes: dto.notes,
        },
      });

      if (targetStaffIds.length > 0) {
        await tx.festivalAdjustmentEmployee.createMany({
          data: targetStaffIds.map((staffId) => ({
            adjustmentId: created.id,
            staffId,
          })),
          skipDuplicates: true,
        });
      }

      return created;
    });

    return this.applyAdjustment(adjustment.id, createdBy);
  }

  /**
   * Idempotently applies festival adjustment to attendance records & logs history.
   * Prevents the same adjustment from being applied twice.
   */
  async applyAdjustment(adjustmentId: string, performedBy?: string) {
    const adjustment = await this.prisma.festivalAdjustment.findUnique({
      where: { id: adjustmentId },
      include: { employees: true },
    });

    if (!adjustment) throw new NotFoundException('Festival adjustment not found');
    if (adjustment.isApplied) {
      return {
        ...adjustment,
        alreadyApplied: true,
        message: 'Festival adjustment was already applied',
      };
    }

    const month = adjustment.festivalDate.toISOString().slice(0, 7);

    await this.prisma.$transaction(async (tx) => {
      for (const emp of adjustment.employees) {
        if (!emp.appliedOnFestivalDay) {
          await tx.attendance.updateMany({
            where: { staffId: emp.staffId, date: adjustment.festivalDate },
            data: {
              requiredHours: adjustment.festivalDayRequiredHours,
              festivalAdjustmentId: adjustment.id,
            },
          });
        }

        if (!emp.appliedOnNextDay) {
          await tx.attendance.updateMany({
            where: { staffId: emp.staffId, date: adjustment.nextWorkingDate },
            data: {
              requiredHours: adjustment.nextDayRequiredHours,
              festivalAdjustmentId: adjustment.id,
            },
          });
        }

        await tx.festivalAdjustmentEmployee.update({
          where: { id: emp.id },
          data: { appliedOnFestivalDay: true, appliedOnNextDay: true },
        });

        await tx.salaryCalculationLog.create({
          data: {
            staffId: emp.staffId,
            month,
            action: 'FESTIVAL_ADJUSTMENT',
            policyType: 'FESTIVAL_CARRY_FORWARD',
            details: {
              adjustmentId: adjustment.id,
              festivalName: adjustment.festivalName,
              festivalDate: adjustment.festivalDate,
              nextWorkingDate: adjustment.nextWorkingDate,
              festivalDayRequiredHours: adjustment.festivalDayRequiredHours,
              nextDayRequiredHours: adjustment.nextDayRequiredHours,
            },
            performedBy,
          },
        });
      }

      await tx.festivalAdjustment.update({
        where: { id: adjustment.id },
        data: { isApplied: true, appliedAt: new Date() },
      });
    });

    return this.prisma.festivalAdjustment.findUnique({
      where: { id: adjustment.id },
      include: {
        employees: {
          include: {
            staff: { select: { id: true, employeeId: true, name: true, department: true } },
          },
        },
      },
    });
  }

  async listAdjustments() {
    return this.prisma.festivalAdjustment.findMany({
      include: {
        employees: {
          include: {
            staff: { select: { id: true, employeeId: true, name: true, department: true } },
          },
        },
      },
      orderBy: { festivalDate: 'desc' },
    });
  }
}
