import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsString, MaxLength, ValidateIf } from 'class-validator';

export class UpdateAddressDto {
  @ApiPropertyOptional({ example: 'Work', maxLength: 80 })
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(80)
  label?: string;

  @ApiPropertyOptional({ example: 'Friedrichstraße 20' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(500)
  addressLine?: string;

  @ApiPropertyOptional({ example: 'Berlin', maxLength: 100 })
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(100)
  city?: string;

  @ApiPropertyOptional({ example: 'Office, 2nd floor' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(1000)
  additionalDetails?: string;

  @ApiPropertyOptional({ example: true })
  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  isDefault?: boolean;
}
