import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { HolidayType } from '@prisma/client';

@Injectable()
export class HolidayService {
  constructor(private readonly prisma: PrismaService) {}

  async listHolidays(month?: string) {
    const where: any = { isActive: true };
    if (month) {
      const [y, m] = month.split('-').map(Number);
      where.date = {
        gte: new Date(y, m - 1, 1),
        lt: new Date(y, m, 1),
      };
    }
    return this.prisma.holiday.findMany({
      where,
      orderBy: { date: 'asc' },
    });
  }

  async createHoliday(dto: {
    name: string;
    date: string;
    type?: HolidayType;
    isPaid?: boolean;
    isOptionalWorking?: boolean;
    allowOvertime?: boolean;
    overtimeMultiplier?: number;
    description?: string;
  }) {
    try {
      return await this.prisma.holiday.create({
        data: {
          name: dto.name.trim(),
          date: new Date(dto.date),
          type: dto.type ?? HolidayType.FESTIVAL,
          isPaid: dto.isPaid ?? true,
          isOptionalWorking: dto.isOptionalWorking ?? false,
          allowOvertime: dto.allowOvertime ?? true,
          overtimeMultiplier: dto.overtimeMultiplier ?? 1,
          description: dto.description,
        },
      });
    } catch (err: any) {
      if (err?.code === 'P2002') {
        throw new ConflictException(
          'A holiday with this name already exists on this date',
        );
      }
      throw err;
    }
  }

  async updateHoliday(
    id: string,
    dto: Partial<{
      name: string;
      date: string;
      type: HolidayType;
      isPaid: boolean;
      isOptionalWorking: boolean;
      allowOvertime: boolean;
      overtimeMultiplier: number;
      description: string;
      isActive: boolean;
    }>,
  ) {
    const existing = await this.prisma.holiday.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Holiday not found');

    return this.prisma.holiday.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name.trim() }),
        ...(dto.date !== undefined && { date: new Date(dto.date) }),
        ...(dto.type !== undefined && { type: dto.type }),
        ...(dto.isPaid !== undefined && { isPaid: dto.isPaid }),
        ...(dto.isOptionalWorking !== undefined && { isOptionalWorking: dto.isOptionalWorking }),
        ...(dto.allowOvertime !== undefined && { allowOvertime: dto.allowOvertime }),
        ...(dto.overtimeMultiplier !== undefined && { overtimeMultiplier: dto.overtimeMultiplier }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
    });
  }

  async deleteHoliday(id: string) {
    const existing = await this.prisma.holiday.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Holiday not found');
    return this.prisma.holiday.delete({ where: { id } });
  }
}
