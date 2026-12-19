import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, ValidateIf } from 'class-validator';
import { product_visibility } from '../../generated/prisma/enums';
export class UpdateProductVisibilityDto {
  @ApiPropertyOptional({ enum: product_visibility, example: product_visibility.HIDDEN }) @ValidateIf((_o, v) => v !== undefined) @IsEnum(product_visibility) visibility?: product_visibility;
  @ApiPropertyOptional({ example: false }) @ValidateIf((_o, v) => v !== undefined) @IsBoolean() showOnHome?: boolean;
  @ApiPropertyOptional({ example: false }) @ValidateIf((_o, v) => v !== undefined) @IsBoolean() showOnMenu?: boolean;
}
