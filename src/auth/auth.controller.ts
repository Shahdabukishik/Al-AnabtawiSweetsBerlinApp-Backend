import {
  Controller,
  Get,
  Req,
  UseGuards,
  UnauthorizedException,
} from '@nestjs/common';

import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { AuthService } from './auth.service';
import { AuthProfileDto } from './auth-profile.dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import type { AuthenticatedRequest } from './auth.types';

@ApiTags('Authentication')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('me')
  @ApiOperation({
    summary: 'Get the authenticated application user profile',
  })
  @ApiResponse({
    status: 200,
    type: AuthProfileDto,
  })
  async me(
    @Req() request: AuthenticatedRequest,
  ): Promise<AuthProfileDto> {
    const identity = request.authIdentity;

    if (!identity) {
      throw new UnauthorizedException();
    }

    return this.authService.findById(identity.id);
  }

}
