import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { existsSync, mkdirSync } from 'fs';
import { extname } from 'path';
import { ExpenseService } from './expense.service';
import { CreateExpenseDto, RejectExpenseDto, UpdateExpenseDto } from './dto/expense.dto';
import { Permissions } from '../auth/permissions.decorator';
import { Permission } from '../auth/permission.enum';
import { ExpenseStatus } from '@prisma/client';

const expenseUploadStorage = diskStorage({
  destination: (_req, _file, cb) => {
    const dir = 'uploads/expenses';
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `exp-${unique}${extname(file.originalname || '')}`);
  },
});

@Controller('expenses')
export class ExpenseController {
  constructor(private readonly expenseService: ExpenseService) {}

  @Get()
  @Permissions(Permission.HR_PAYROLL_READ)
  findAll(
    @Query('month') month?: string,
    @Query('category') category?: string,
    @Query('status') status?: ExpenseStatus,
    @Query('search') search?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    return this.expenseService.findAll({
      month,
      category,
      status,
      search,
      fromDate,
      toDate,
    });
  }

  @Get('summary')
  @Permissions(Permission.HR_PAYROLL_READ)
  getSummary(@Query('month') month?: string) {
    return this.expenseService.getSummary(month);
  }

  @Post()
  @Permissions(Permission.HR_PAYROLL_MANAGE)
  @UseInterceptors(FileInterceptor('receipt', { storage: expenseUploadStorage }))
  create(
    @Body() dto: CreateExpenseDto,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: any,
  ) {
    return this.expenseService.create(dto, file, req.user?.email);
  }

  @Put(':id')
  @Permissions(Permission.HR_PAYROLL_MANAGE)
  @UseInterceptors(FileInterceptor('receipt', { storage: expenseUploadStorage }))
  update(
    @Param('id') id: string,
    @Body() dto: UpdateExpenseDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.expenseService.update(id, dto, file);
  }

  @Put(':id/approve')
  @Permissions(Permission.HR_PAYROLL_APPROVE)
  approve(@Param('id') id: string, @Req() req: any) {
    return this.expenseService.approve(id, req.user?.email);
  }

  @Put(':id/reject')
  @Permissions(Permission.HR_PAYROLL_APPROVE)
  reject(
    @Param('id') id: string,
    @Body() dto: RejectExpenseDto,
    @Req() req: any,
  ) {
    return this.expenseService.reject(id, dto.reason, req.user?.email);
  }

  @Delete(':id')
  @Permissions(Permission.HR_PAYROLL_MANAGE)
  remove(@Param('id') id: string) {
    return this.expenseService.remove(id);
  }
}
