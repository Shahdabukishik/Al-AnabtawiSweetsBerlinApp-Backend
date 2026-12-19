import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedIdentity } from '../auth/auth.types';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/optional-jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../auth/roles';
import { CheckoutDto } from './dto/checkout.dto';
import { AssignDriverDto, CancelOrderDto, DeliveryFeeDto, DriverOrdersQueryDto, OrderActivityQueryDto, OrderListQueryDto, TrackOrderDto, UpdateDeliveryStatusDto, UpdateOrderDto, UpdateOrderStatusDto } from './dto/order-management.dto';
import { OrdersService } from './orders.service';

@ApiTags('Orders')
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post('checkout') @UseGuards(OptionalJwtAuthGuard) @ApiOperation({ summary: 'Create an order from the authenticated cart or guest selections' })
  checkout(@Body() input: CheckoutDto, @Req() request: AuthenticatedRequest) { return this.orders.checkout(request.authIdentity?.id ?? null, input); }

  @Get('my-orders') @UseGuards(JwtAuthGuard) @ApiBearerAuth() mine(@CurrentUser() user: AuthenticatedIdentity) { return this.orders.mine(user.id); }
  @Get('my-orders/:orderId') @UseGuards(JwtAuthGuard) @ApiBearerAuth() mineOne(@CurrentUser() user: AuthenticatedIdentity, @Param('orderId', ParseUUIDPipe) id: string) { return this.orders.mineOne(user.id, id); }
  @Post(':orderId/reorder') @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.CUSTOMER) @ApiBearerAuth() reorder(@CurrentUser() user: AuthenticatedIdentity, @Param('orderId', ParseUUIDPipe) id: string) { return this.orders.reorder(user.id, id); }
  @Post('track') track(@Body() input: TrackOrderDto) { return this.orders.track(input.orderId, input.phoneNumber); }

  @Get('delivery-fee') @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.ADMIN) @ApiBearerAuth() fee() { return this.orders.fee(); }
  @Patch('delivery-fee') @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.ADMIN) @ApiBearerAuth() updateFee(@Body() input: DeliveryFeeDto) { return this.orders.updateFee(input.deliveryFee); }

  @Get() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.ADMIN, UserRole.EMPLOYEE) @ApiBearerAuth() list(@Query() query: OrderListQueryDto) { return this.orders.list(query); }
  @Get(':orderId') @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.ADMIN, UserRole.EMPLOYEE) @ApiBearerAuth() find(@Param('orderId', ParseUUIDPipe) id: string) { return this.orders.find(id); }
  @Patch(':orderId') @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.ADMIN, UserRole.EMPLOYEE) @ApiBearerAuth() edit(@Param('orderId', ParseUUIDPipe) id: string, @Body() input: UpdateOrderDto, @CurrentUser() user: AuthenticatedIdentity, @Req() req: AuthenticatedRequest) { return this.orders.updateOrder(id, user.id, req.user?.role ?? 'EMPLOYEE', input); }
  @Patch(':orderId/status') @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.ADMIN, UserRole.EMPLOYEE) @ApiBearerAuth() status(@Param('orderId', ParseUUIDPipe) id: string, @Body() input: UpdateOrderStatusDto, @CurrentUser() user: AuthenticatedIdentity, @Req() req: AuthenticatedRequest) { return this.orders.status(id, input.status, user.id, req.user?.role); }
  @Patch(':orderId/cancel') @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.ADMIN, UserRole.EMPLOYEE) @ApiBearerAuth() cancel(@Param('orderId', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedIdentity, @Req() req: AuthenticatedRequest, @Body() body: CancelOrderDto = new CancelOrderDto()) { return this.orders.cancel(id, user.id, req.user?.role, body.reason); }
  @Patch(':orderId/assign-driver') @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.ADMIN, UserRole.EMPLOYEE) @ApiBearerAuth() assign(@Param('orderId', ParseUUIDPipe) id: string, @Body() input: AssignDriverDto, @CurrentUser() user: AuthenticatedIdentity, @Req() req: AuthenticatedRequest) { return this.orders.assignDriver(id, input.driverId, user.id, req.user?.role ?? 'EMPLOYEE'); }
  @Get(':orderId/activity') @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.ADMIN, UserRole.EMPLOYEE) @ApiBearerAuth() activity(@Param('orderId', ParseUUIDPipe) id: string, @Query() query: OrderActivityQueryDto) { return this.orders.activityHistory(id, query); }
}

@ApiTags('Driver Orders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.DRIVER)
@Controller('driver/orders')
export class DriverOrdersController {
  constructor(private readonly orders: OrdersService) {}
  @Get() @ApiOperation({ summary: 'List orders assigned to the authenticated driver' }) list(@Query() query: DriverOrdersQueryDto, @CurrentUser() user: AuthenticatedIdentity) { return this.orders.driverList(user.id, query); }
  @Get(':orderId') @ApiOperation({ summary: 'Get an order assigned to the authenticated driver' }) find(@Param('orderId', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedIdentity) { return this.orders.driverFind(user.id, id); }
  @Patch(':orderId/delivery-status') @ApiOperation({ summary: 'Update delivery status for an assigned order' }) status(@Param('orderId', ParseUUIDPipe) id: string, @Body() input: UpdateDeliveryStatusDto, @CurrentUser() user: AuthenticatedIdentity) { return this.orders.updateDelivery(user.id, id, input); }
}
