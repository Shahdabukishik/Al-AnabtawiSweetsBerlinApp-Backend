import { ApiProperty } from '@nestjs/swagger';
import { UserRole, type UserRole as UserRoleType } from './roles';

export class AuthProfileDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ nullable: true, example: 'user@example.com' })
  email!: string | null;

  @ApiProperty({ nullable: true, example: 'User Name' })
  fullName!: string | null;

  @ApiProperty({ nullable: true, example: null })
  phone!: string | null;

  @ApiProperty({ enum: Object.values(UserRole) })
  role!: UserRoleType;
}
