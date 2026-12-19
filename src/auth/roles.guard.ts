import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedRequest } from './auth.types';
import { ROLES_KEY } from './roles.decorator';
import type { UserRole } from './roles';
import { AuthService } from './auth.service';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [context.getHandler(), context.getClass()]);
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!required?.length) return true;
    const identity = request.authIdentity;
    if (!identity) throw new ForbiddenException('Insufficient permissions');
    const user = await this.authService.findById(identity.id);
    request.user = user;
    if (!required.includes(user.role as UserRole)) throw new ForbiddenException('Insufficient permissions');
    return true;
  }
}
