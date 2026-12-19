import { Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedIdentity } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthProfileDto } from '../auth/auth-profile.dto';
import { UsersService } from './users.service';

@ApiTags('Authentication')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('auth')
export class UsersSyncController {
  constructor(private readonly users: UsersService) {}

  @Post('sync')
  @HttpCode(200)
  @ApiOperation({ summary: 'Synchronize the authenticated Supabase user profile' })
  @ApiResponse({ status: 200, type: AuthProfileDto })
  synchronize(@CurrentUser() identity: AuthenticatedIdentity): Promise<AuthProfileDto> {
    return this.users.synchronize(identity);
  }
}
