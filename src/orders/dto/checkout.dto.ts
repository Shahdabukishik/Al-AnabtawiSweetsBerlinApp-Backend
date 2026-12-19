import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsEnum, IsInt, IsOptional, IsString, IsUUID, MaxLength, Min, ValidateNested } from 'class-validator';
import { fulfillment_type, payment_method } from '../../generated/prisma/client';

export class CheckoutItemDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() productId!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() variantId!: string;
  @ApiProperty({ minimum: 1 }) @IsInt() @Min(1) quantity!: number;
}
export class CheckoutAddressDto {
  @ApiProperty() @IsString() @MaxLength(500) addressLine!: string;
  @ApiProperty() @IsString() @MaxLength(100) city!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(20) postalCode?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(1000) additionalDetails?: string;
}
export class CheckoutDto {
  @ApiProperty() @IsString() @MaxLength(150) customerName!: string;
  @ApiProperty() @IsString() @MaxLength(30) customerPhone!: string;
  @ApiProperty({ enum: fulfillment_type }) @IsEnum(fulfillment_type) orderType!: fulfillment_type;
  @ApiProperty({ enum: payment_method }) @IsEnum(payment_method) paymentMethod!: payment_method;
  @ApiPropertyOptional() @IsOptional() @IsUUID() addressId?: string;
  @ApiPropertyOptional({ type: CheckoutAddressDto }) @IsOptional() @ValidateNested() @Type(() => CheckoutAddressDto) address?: CheckoutAddressDto;
  @ApiPropertyOptional() @IsOptional() @IsString() addressLabel?: string;
  @ApiPropertyOptional({ type: [CheckoutItemDto] }) @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => CheckoutItemDto) items?: CheckoutItemDto[];
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(100) idempotencyKey?: string;
}
