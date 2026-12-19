import { Type } from 'class-transformer';
import { Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';
export const PRODUCT_SORTS = ['name_asc', 'name_desc', 'price_asc', 'price_desc', 'newest', 'sort_order'] as const;
export class QueryProductsDto {
  @ApiPropertyOptional({ example: '0f54a35e-6cc8-4221-b271-6f1f1c208a44' }) @IsOptional() @IsUUID() categoryId?: string;
  @ApiPropertyOptional({ example: 'chocolate' }) @IsOptional() @IsString() search?: string;
  @ApiPropertyOptional({ example: true }) @IsOptional() @Transform(({ value }) => value === 'true' ? true : value === 'false' ? false : value) @IsBoolean() isVegan?: boolean;
  @ApiPropertyOptional({ enum: PRODUCT_SORTS, example: 'price_asc' }) @IsOptional() @IsIn(PRODUCT_SORTS) sortBy: typeof PRODUCT_SORTS[number] = 'sort_order';
  @ApiPropertyOptional({ example: 1, minimum: 1, default: 1 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @ApiPropertyOptional({ example: 20, minimum: 1, maximum: 100, default: 20 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
}
