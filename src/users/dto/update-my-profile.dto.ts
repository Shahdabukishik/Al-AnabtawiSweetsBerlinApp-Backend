import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, MaxLength, ValidateIf } from 'class-validator';

export class UpdateMyProfileDto {
  @ApiPropertyOptional({ maxLength: 150 })
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(150)
  fullName?: string;

  @ApiPropertyOptional({ nullable: true, maxLength: 30 })
  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(30)
  phone?: string | null;
}
