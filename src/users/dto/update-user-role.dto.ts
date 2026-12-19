import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { UserRole } from '../../auth/roles';

export class UpdateUserRoleDto {
  @ApiProperty({ enum: Object.values(UserRole) })
  @IsIn(Object.values(UserRole))
  role!: UserRole;
}
