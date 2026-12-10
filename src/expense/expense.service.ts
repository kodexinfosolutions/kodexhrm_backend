import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateExpenseDto, UpdateExpenseDto } from './dto/expense.dto';
import { ExpenseStatus } from '@prisma/client';

@Injectable()
export class ExpenseService {
  constructor(private readonly prisma: PrismaService) {}

  private async getNextExpenseNo(): Promise<string> {
    const year = new Date().getFullYear();
    const prefix = `EXP-${year}-`;
    const latest = await this.prisma.expense.findFirst({
      where: { expenseNo: { startsWith: prefix } },
      orderBy: { expenseNo: 'desc' },
      select: { expenseNo: true },
    });
    const lastNum = latest?.expenseNo ? parseInt(latest.expenseNo.replace(prefix, ''), 10) || 0 : 0;
    return `${prefix}${String(lastNum + 1).padStart(5, '0')}`;
  }

  async findAll(query: {
    month?: string;
    category?: string;
    status?: ExpenseStatus;
    search?: string;
    fromDate?: string;
    toDate?: string;
  }) {
    const where: any = {};
    if (query.month) where.month = query.month;
    if (query.category) where.category = query.category;
    if (query.status) where.status = query.status;
    if (query.fromDate || query.toDate) {
      where.expenseDate = {};
      if (query.fromDate) where.expenseDate.gte = new Date(query.fromDate);
      if (query.toDate) where.expenseDate.lte = new Date(query.toDate);
    }
    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { paidTo: { contains: q, mode: 'insensitive' } },
        { expenseNo: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
      ];
    }

    return this.prisma.expense.findMany({
      where,
      orderBy: [{ expenseDate: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async getSummary(month?: string) {
    const where: any = month ? { month } : {};
    const all = await this.prisma.expense.findMany({ where });

    const totalAmount = all.reduce((s, e) => s + Number(e.amount || 0), 0);
    const pending = all.filter((e) => e.status === ExpenseStatus.PENDING);
    const approved = all.filter((e) => e.status === ExpenseStatus.APPROVED);
    const rejected = all.filter((e) => e.status === ExpenseStatus.REJECTED);

    const catMap: Record<string, { category: string; count: number; totalAmount: number; approvedAmount: number }> = {};
    const monthMap: Record<
      string,
      { month: string; count: number; totalAmount: number; approvedAmount: number; pendingAmount: number; rejectedAmount: number }
    > = {};

    for (const e of all) {
      const amt = Number(e.amount || 0);
      if (!catMap[e.category]) {
        catMap[e.category] = { category: e.category, count: 0, totalAmount: 0, approvedAmount: 0 };
      }
      catMap[e.category].count += 1;
      catMap[e.category].totalAmount += amt;
      if (e.status === ExpenseStatus.APPROVED) catMap[e.category].approvedAmount += amt;

      if (!monthMap[e.month]) {
        monthMap[e.month] = {
          month: e.month,
          count: 0,
          totalAmount: 0,
          approvedAmount: 0,
          pendingAmount: 0,
          rejectedAmount: 0,
        };
      }
      monthMap[e.month].count += 1;
      monthMap[e.month].totalAmount += amt;
      if (e.status === ExpenseStatus.APPROVED) monthMap[e.month].approvedAmount += amt;
      else if (e.status === ExpenseStatus.PENDING) monthMap[e.month].pendingAmount += amt;
      else if (e.status === ExpenseStatus.REJECTED) monthMap[e.month].rejectedAmount += amt;
    }

    return {
      summary: {
        totalAmount,
        pendingAmount: pending.reduce((s, e) => s + Number(e.amount || 0), 0),
        approvedAmount: approved.reduce((s, e) => s + Number(e.amount || 0), 0),
        rejectedAmount: rejected.reduce((s, e) => s + Number(e.amount || 0), 0),
        totalCount: all.length,
        pendingCount: pending.length,
        approvedCount: approved.length,
        rejectedCount: rejected.length,
      },
      categoryBreakdown: Object.values(catMap).sort((a, b) => b.totalAmount - a.totalAmount),
      monthlyBreakdown: Object.values(monthMap).sort((a, b) => b.month.localeCompare(a.month)),
    };
  }

  async create(dto: CreateExpenseDto, file?: Express.Multer.File, userEmail?: string) {
    const expenseNo = await this.getNextExpenseNo();
    const dateObj = new Date(dto.expenseDate);
    const month = dto.expenseDate.slice(0, 7);

    return this.prisma.expense.create({
      data: {
        expenseNo,
        title: dto.title.trim(),
        category: dto.category,
        amount: Number(dto.amount),
        expenseDate: dateObj,
        month,
        paymentMethod: dto.paymentMethod || 'CASH',
        paidTo: dto.paidTo.trim(),
        description: dto.description?.trim() || null,
        receiptUrl: file ? `/uploads/expenses/${file.filename}` : null,
        receiptName: file ? file.originalname : null,
        status: ExpenseStatus.PENDING,
        createdBy: userEmail || null,
      },
    });
  }

  async update(id: string, dto: UpdateExpenseDto, file?: Express.Multer.File) {
    const existing = await this.prisma.expense.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Expense not found');
    if (existing.status !== ExpenseStatus.PENDING) {
      throw new BadRequestException('Only PENDING expenses can be edited');
    }

    const data: any = {
      ...(dto.title !== undefined && { title: dto.title.trim() }),
      ...(dto.category !== undefined && { category: dto.category }),
      ...(dto.amount !== undefined && { amount: Number(dto.amount) }),
      ...(dto.paymentMethod !== undefined && { paymentMethod: dto.paymentMethod }),
      ...(dto.paidTo !== undefined && { paidTo: dto.paidTo.trim() }),
      ...(dto.description !== undefined && { description: dto.description?.trim() || null }),
    };

    if (dto.expenseDate) {
      data.expenseDate = new Date(dto.expenseDate);
      data.month = dto.expenseDate.slice(0, 7);
    }

    if (file) {
      data.receiptUrl = `/uploads/expenses/${file.filename}`;
      data.receiptName = file.originalname;
    }

    return this.prisma.expense.update({ where: { id }, data });
  }

  async approve(id: string, userEmail?: string) {
    const existing = await this.prisma.expense.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Expense not found');
    if (existing.status !== ExpenseStatus.PENDING) {
      throw new BadRequestException('Only PENDING expenses can be approved');
    }
    return this.prisma.expense.update({
      where: { id },
      data: {
        status: ExpenseStatus.APPROVED,
        approvedBy: userEmail || 'admin',
        approvedAt: new Date(),
        rejectionReason: null,
      },
    });
  }

  async reject(id: string, reason: string, userEmail?: string) {
    const existing = await this.prisma.expense.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Expense not found');
    if (existing.status !== ExpenseStatus.PENDING) {
      throw new BadRequestException('Only PENDING expenses can be rejected');
    }
    return this.prisma.expense.update({
      where: { id },
      data: {
        status: ExpenseStatus.REJECTED,
        approvedBy: userEmail || 'admin',
        approvedAt: new Date(),
        rejectionReason: reason,
      },
    });
  }

  async remove(id: string) {
    const existing = await this.prisma.expense.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Expense not found');
    return this.prisma.expense.delete({ where: { id } });
  }
}
