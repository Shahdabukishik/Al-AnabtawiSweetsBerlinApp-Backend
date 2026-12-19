import { Controller, Get, Query, UseGuards, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Res as ResponseDecorator } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../auth/roles';
import { StaffService } from './staff.service';

@ApiTags('Admin Dashboard') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.ADMIN) @Controller('admin/dashboard')
export class AdminController {
  constructor(private readonly staff: StaffService) {}
  @Get('overview') overview(@Query() q: any) { return this.staff.overview(q); }
  @Get('sales') sales(@Query() q: any) { return this.staff.sales(q); }
  @Get('orders') orders(@Query() q: any) { return this.staff.ordersReport(q); }
  @Get('products') products(@Query() q: any) { return this.staff.products(q); }
  @Get('customers') customers(@Query() q: any) { return this.staff.customers(q); }
}
@ApiTags('Accountant') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.ACCOUNTANT) @Controller('accountant')
export class AccountantController {
  constructor(private readonly staff: StaffService) {}
  @Get('dashboard') dashboard(@Query() q: any) { return this.staff.overview(q); }
  @Get('reports/sales') sales(@Query() q: any) { return this.staff.sales(q); }
  @Get('reports/orders') ordersReport(@Query() q: any) { return this.staff.ordersReport(q); }
  @Get('reports/payments') payments(@Query() q: any) { return this.staff.payments(q); }
  @Get('reports/delivery-fees') deliveryFees(@Query() q: any) { return this.staff.deliveryFees(q); }
  @Get('reports/cancellations') cancellations(@Query() q: any) { return this.staff.cancellations(q); }
  @Get('orders') list(@Query() q: any) { return this.staff.orderList(q); }
  @Get('orders/:id') get(@Param('id', ParseUUIDPipe) id: string) { return this.staff.orderDetails(id); }
  @Get('reports/export') async export(@Query() q: any, @ResponseDecorator({ passthrough: true }) res: Response) { const file = await this.staff.export(q); res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); res.setHeader('Content-Disposition', `attachment; filename="${file.name}"`); return file.buffer; }
}
