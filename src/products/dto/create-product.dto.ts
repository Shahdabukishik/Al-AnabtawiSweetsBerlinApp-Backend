import { plainToInstance, Transform, Type } from 'class-transformer';
import { BadRequestException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsBoolean, IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, Min, ValidateIf, ValidateNested } from 'class-validator';
import { product_visibility } from '../../generated/prisma/enums';
import { ProductVariantDto } from './product-variant.dto';
export class CreateProductDto {
  @ApiProperty({ example: 'Chocolate Cake' }) @IsString() @IsNotEmpty() @MaxLength(200) nameEn!: string;
  @ApiProperty({ example: 'Schokoladenkuchen' }) @IsString() @IsNotEmpty() @MaxLength(200) nameDe!: string;
  @ApiPropertyOptional({ example: 'Delicious chocolate cake' }) @IsOptional() @IsString() descriptionEn?: string;
  @ApiPropertyOptional({ example: 'Leckerer Schokoladenkuchen' }) @IsOptional() @IsString() descriptionDe?: string;
  @ApiPropertyOptional({ example: '0f54a35e-6cc8-4221-b271-6f1f1c208a44', nullable: true }) @IsOptional() @IsUUID() categoryId?: string | null;
  @ApiPropertyOptional({ example: false, default: false }) @Transform(({ value }) => parseMultipartBoolean(value)) @ValidateIf((_o, v) => v !== undefined) @IsBoolean() isVegan?: boolean;
  @ApiPropertyOptional({ example: true, default: false }) @Transform(({ value }) => parseMultipartBoolean(value)) @ValidateIf((_o, v) => v !== undefined) @IsBoolean() showOnHome?: boolean;
  @ApiPropertyOptional({ example: true, default: true }) @Transform(({ value }) => parseMultipartBoolean(value)) @ValidateIf((_o, v) => v !== undefined) @IsBoolean() showOnMenu?: boolean;
  @ApiPropertyOptional({ enum: product_visibility, example: product_visibility.VISIBLE }) @ValidateIf((_o, v) => v !== undefined) @IsEnum(product_visibility) visibility?: product_visibility;
  @ApiPropertyOptional({ example: 1, minimum: 0, default: 0 }) @Transform(({ value }) => parseMultipartNumber(value)) @ValidateIf((_o, v) => v !== undefined) @IsInt() @Min(0) sortOrder?: number;
  @ApiProperty({ type: [ProductVariantDto], example: [{ size: 'Small', price: 10 }, { size: 'Large', price: 20 }] })
  @Transform(({ value }) => parseMultipartVariants(value)) @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => ProductVariantDto) variants!: ProductVariantDto[];
}

function parseMultipartBoolean(value: unknown): unknown {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
}

function parseMultipartNumber(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  if (!value.trim()) return Number.NaN;
  return Number(value);
}

function parseMultipartVariants(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? plainToInstance(ProductVariantDto, parsed)
      : parsed;
  } catch {
    throw new BadRequestException('variants must be a valid JSON array');
  }
}
