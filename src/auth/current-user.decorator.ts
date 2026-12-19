import { createParamDecorator, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { AuthenticatedIdentity, AuthenticatedRequest } from './auth.types';

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedIdentity => {
    const identity = context.switchToHttp().getRequest<AuthenticatedRequest>().authIdentity;
    if (!identity) throw new UnauthorizedException();
    return identity;
  },
);
