import { ExecutionContext, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard';
import { SupabaseJwtStrategy } from './supabase-jwt.strategy';
import { AuthService } from './auth.service';
import type { AuthenticatedRequest } from './auth.types';

@Injectable()
export class OptionalJwtAuthGuard extends JwtAuthGuard {
  constructor(strategy: SupabaseJwtStrategy, private readonly authService: AuthService) { super(strategy); }
  async canActivate(context: ExecutionContext): Promise<boolean> {
    try { await super.canActivate(context); }
    catch (error) { if (error instanceof UnauthorizedException) return true; throw error; }
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (request.authIdentity) {
      try { request.user = await this.authService.findById(request.authIdentity.id); }
      catch (error) { if (!(error instanceof NotFoundException)) throw error; }
    }
    return true;
  }
}
