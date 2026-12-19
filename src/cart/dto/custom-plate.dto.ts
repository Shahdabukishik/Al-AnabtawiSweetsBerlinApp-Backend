import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMinSize, ArrayUnique, IsArray, IsEnum, IsUUID, ValidateNested } from 'class-validator';
import { syrup_preference } from '../../generated/prisma/client';

export class CustomPlateItemDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  productId!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  variantId!: string;
}

export class CustomPlateDto {
  @ApiProperty({ enum: syrup_preference })
  @IsEnum(syrup_preference)
  syrupPreference!: syrup_preference;

  @ApiProperty({ type: [CustomPlateItemDto], minItems: 1 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique((item: CustomPlateItemDto) => item?.productId)
  @ValidateNested({ each: true })
  @Type(() => CustomPlateItemDto)
  items!: CustomPlateItemDto[];
}
