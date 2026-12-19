import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
export class ProductVariantDto {
  @ApiPropertyOptional({ description: 'Existing variant ID when retaining or changing a variant', example: '5a13de9b-3a2e-4fd2-b645-770b2d3a6701' })
  @IsOptional() @IsUUID()
  id?: string;
  @ApiProperty({ example: 'Large Box' })
  @IsString() @IsNotEmpty() @MaxLength(80)
  size!: string;
  @ApiProperty({ example: 35, minimum: 0.01 })
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) @Max(9999999999.99)
  price!: number;
}
