import { ApiProperty } from '@nestjs/swagger';
import { Allow, IsArray, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

class MergeCartItemDto {
  @Allow()
  productId!: unknown;

  @Allow()
  variantId!: unknown;

  @Allow()
  quantity!: unknown;

  @Allow()
  syrupPreference?: unknown;

  @Allow()
  type?: unknown;

  @Allow()
  items?: unknown;
}

/** Items are checked individually in the service so one bad guest item does not reject the whole merge. */
export class MergeCartDto {
  @ApiProperty({ type: 'array', items: { type: 'object' }, example: [{ productId: '5a13de9b-3a2e-4fd2-b645-770b2d3a6701', variantId: '22a2f421-4b19-4d4d-96e6-bb0de8ddc8bf', quantity: 2 }] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MergeCartItemDto)
  items!: MergeCartItemDto[];
}
