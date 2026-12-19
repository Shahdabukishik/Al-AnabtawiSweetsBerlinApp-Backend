import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import type { AuthenticatedRequest } from './auth.types';
import { SupabaseJwtStrategy } from './supabase-jwt.strategy';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly strategy: SupabaseJwtStrategy,
  ) { }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();

    const authorization = request.headers.authorization;
    const match = authorization?.match(/^Bearer\s+([^\s]+)$/i);

    if (!match) {
      throw new UnauthorizedException('Bearer access token is required');
    }

    request.authIdentity = await this.strategy.verify(match[1]);

    return true;
  }
}
