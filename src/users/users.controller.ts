import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags , ApiQuery} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedIdentity } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../auth/roles';
import { RolesGuard } from '../auth/roles.guard';
import { UpdateMyProfileDto } from './dto/update-my-profile.dto';
import { UpdateUserRoleDto } from './dto/update-user-role.dto';
import { QueryUsersDto } from './dto/query-users.dto';
import { UsersService } from './users.service';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) { }

  @Get('me')
  @ApiOperation({ summary: 'Get the authenticated user profile' })
  me(@CurrentUser() user: AuthenticatedIdentity) {
    return this.users.findMe(user.id);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update the authenticated user profile' })
  updateMe(@CurrentUser() user: AuthenticatedIdentity, @Body() input: UpdateMyProfileDto) {
    return this.users.updateProfile(user.id, input);
  }

  @Get()
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'List users with pagination, search, and role filtering (ADMIN)',
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 20 })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    example: 'shahd',
  })
  @ApiQuery({
    name: 'role',
    required: false,
    enum: Object.values(UserRole),
    example: UserRole.CUSTOMER,
  })
  list(@Query() query: QueryUsersDto) {
    return this.users.list(query);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get a user profile by UUID (ADMIN)' })
  findById(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.users.findById(id);
  }

  @Patch(':id/role')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Change a user role (ADMIN)' })
  updateRole(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() actor: AuthenticatedIdentity, @Body() input: UpdateUserRoleDto) {
    return this.users.updateRole(id, actor.id, input);
  }

  @Patch(':id/status')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Activate or deactivate a Supabase account (ADMIN)' })
  updateStatus(@Param('id', new ParseUUIDPipe()) id: string, @Body() input: UpdateUserStatusDto) {
    return this.users.updateStatus(id, input.active);
  }

  @Get(':id/orders')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'List a user’s orders (ADMIN)' })
  userOrders(@Param('id', new ParseUUIDPipe()) id: string) { return this.users.userOrders(id); }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a user profile (ADMIN)' })
  updateByAdmin(@Param('id', new ParseUUIDPipe()) id: string, @Body() input: UpdateMyProfileDto) {
    return this.users.updateByAdmin(id, input);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a user account while retaining order history (ADMIN)' })
  async delete(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() actor: AuthenticatedIdentity) {
    await this.users.deleteUser(id, actor.id);
    return { message: 'User account deleted' };
  }
}
