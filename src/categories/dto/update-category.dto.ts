import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsNotEmpty, IsString, MaxLength, Min, ValidateIf } from 'class-validator';

export class UpdateCategoryDto {
  @ApiPropertyOptional({ example: 'Cakes' })
  @ValidateIf((_o, v) => v !== undefined) @IsString() @IsNotEmpty() @MaxLength(120)
  nameEn?: string;

  @ApiPropertyOptional({ example: 'Kuchen' })
  @ValidateIf((_o, v) => v !== undefined) @IsString() @IsNotEmpty() @MaxLength(120)
  nameDe?: string;

  @ApiPropertyOptional({ example: 1, minimum: 0 })
  @ValidateIf((_o, v) => v !== undefined) @IsInt() @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({ example: true })
  @ValidateIf((_o, v) => v !== undefined) @IsBoolean()
  isActive?: boolean;
}
