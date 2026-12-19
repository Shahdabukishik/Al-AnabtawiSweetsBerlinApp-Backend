import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsDateString, IsEnum, IsInt, IsNumber, IsObject, IsOptional, IsString, IsUUID, Max, MaxLength, Min, ValidateNested, ValidateIf } from 'class-validator';
import { delivery_status, fulfillment_type, order_status, payment_method, syrup_preference } from '../../generated/prisma/client';

export class UpdateOrderStatusDto { @ApiProperty({ enum: order_status }) @IsEnum(order_status) status!: order_status; }
export class DeliveryFeeDto { @ApiProperty({ minimum: 0 }) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) deliveryFee!: number; }
export class TrackOrderDto { @ApiProperty({ format: 'uuid' }) @IsUUID() orderId!: string; @ApiProperty() @IsString() phoneNumber!: string; }
export class OrderListQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsEnum(order_status) status?: order_status;
  @ApiPropertyOptional({ enum: fulfillment_type }) @IsOptional() @IsEnum(fulfillment_type) type?: fulfillment_type;
  @ApiPropertyOptional({ enum: payment_method }) @IsOptional() @IsEnum(payment_method) paymentMethod?: payment_method;
  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID() driverId?: string;
  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID() customerId?: string;
  @ApiPropertyOptional({ enum: delivery_status }) @IsOptional() @IsEnum(delivery_status) deliveryStatus?: delivery_status;
  @ApiPropertyOptional({ minimum: 1, default: 1 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
  @ApiPropertyOptional() @IsOptional() @IsDateString() startDate?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() endDate?: string;
}
export class CustomPlateItemEditDto {
  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID() productId?: string;
  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID() variantId?: string;
  @ApiProperty() @IsString() @MaxLength(200) productNameEn!: string;
  @ApiProperty() @IsString() @MaxLength(200) productNameDe!: string;
  @ApiProperty() @IsString() @MaxLength(80) variantSize!: string;
  @ApiProperty({ minimum: 0 }) @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) unitPrice!: number;
}
export class OrderItemEditDto {
  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID() productId?: string;
  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID() variantId?: string;
  @ApiProperty() @IsString() @MaxLength(200) productNameEn!: string;
  @ApiProperty() @IsString() @MaxLength(200) productNameDe!: string;
  @ApiProperty() @IsString() @MaxLength(80) variantSize!: string;
  @ApiProperty({ minimum: 0 }) @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) unitPrice!: number;
  @ApiProperty({ minimum: 1 }) @Type(() => Number) @IsInt() @Min(1) quantity!: number;
  @ApiProperty({ enum: syrup_preference }) @IsEnum(syrup_preference) syrupPreference!: syrup_preference;
  @ApiPropertyOptional({ type: [CustomPlateItemEditDto] }) @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => CustomPlateItemEditDto) customPlateItems?: CustomPlateItemEditDto[];
}
export class UpdateOrderDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(150) customerName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(30) customerPhone?: string;
  @ApiPropertyOptional({ enum: fulfillment_type }) @IsOptional() @IsEnum(fulfillment_type) orderType?: fulfillment_type;
  @ApiPropertyOptional({ enum: payment_method }) @IsOptional() @IsEnum(payment_method) paymentMethod?: payment_method;
  @ApiPropertyOptional({ type: Object }) @IsOptional() @IsObject() deliveryAddress?: { street?: string; addressLine?: string; city: string; postalCode?: string; additionalDetails?: string };
  @ApiPropertyOptional({ type: [OrderItemEditDto] }) @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => OrderItemEditDto) items?: OrderItemEditDto[];
  @ApiPropertyOptional({ minimum: 0 }) @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) deliveryFee?: number;
}
export class AssignDriverDto { @ApiProperty({ format: 'uuid' }) @IsUUID() driverId!: string; }
export class CancelOrderDto { @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(1000) reason?: string; }
export class UpdateDeliveryStatusDto {
  @ApiProperty({ enum: [delivery_status.PICKED_UP, delivery_status.ON_THE_WAY, delivery_status.DELIVERED, delivery_status.FAILED] }) @IsEnum([delivery_status.PICKED_UP, delivery_status.ON_THE_WAY, delivery_status.DELIVERED, delivery_status.FAILED]) status!: delivery_status;
  @ApiPropertyOptional() @ValidateIf((o: UpdateDeliveryStatusDto) => o.status === delivery_status.FAILED) @IsString() @MaxLength(1000) failureReason?: string;
}
export class DriverOrdersQueryDto {
  @ApiPropertyOptional({ enum: delivery_status }) @IsOptional() @IsEnum(delivery_status) deliveryStatus?: delivery_status;
  @ApiPropertyOptional({ minimum: 1, default: 1 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
  @ApiPropertyOptional() @IsOptional() @IsDateString() startDate?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() endDate?: string;
}
export class OrderActivityQueryDto { @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1; @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20; @ApiPropertyOptional() @IsOptional() @IsString() activityType?: string; }
