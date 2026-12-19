import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsString, MaxLength, Min } from 'class-validator';

export class CreateCategoryDto {
  @ApiProperty({ example: 'Cakes' })
  @IsString() @IsNotEmpty() @MaxLength(120)
  nameEn!: string;

  @ApiProperty({ example: 'Kuchen' })
  @IsString() @IsNotEmpty() @MaxLength(120)
  nameDe!: string;

  @ApiProperty({ example: 1, minimum: 0, default: 0 })
  @IsInt() @Min(0)
  sortOrder = 0;
}
