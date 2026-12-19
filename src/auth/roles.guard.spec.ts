import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';
import { UserRole } from './roles';

describe('RolesGuard', () => {
  const reflector = { getAllAndOverride: jest.fn() };
  const authService = { findById: jest.fn(async (id: string) => ({ id, role: id })) };
  const guard = new RolesGuard(reflector as unknown as Reflector, authService as never);
  const context = (role?: string) => ({
    getHandler: jest.fn(),
    getClass: jest.fn(),
    switchToHttp: () => ({ getRequest: () => ({ authIdentity: role ? { id: role } : undefined }) }),
  }) as unknown as ExecutionContext;

  beforeEach(() => { reflector.getAllAndOverride.mockReset(); authService.findById.mockClear(); });

  it('loads the authoritative ADMIN role for an ADMIN route', async () => {
    reflector.getAllAndOverride.mockReturnValue([UserRole.ADMIN]);
    await expect(guard.canActivate(context(UserRole.ADMIN))).resolves.toBe(true);
    expect(authService.findById).toHaveBeenCalledWith(UserRole.ADMIN);
  });

  it('denies a CUSTOMER on an ADMIN route', async () => {
    reflector.getAllAndOverride.mockReturnValue([UserRole.ADMIN]);
    await expect(guard.canActivate(context(UserRole.CUSTOMER))).rejects.toThrow('Insufficient permissions');
  });

  it('denies an EMPLOYEE on an ACCOUNTANT only route', async () => {
    reflector.getAllAndOverride.mockReturnValue([UserRole.ACCOUNTANT]);
    await expect(guard.canActivate(context(UserRole.EMPLOYEE))).rejects.toThrow('Insufficient permissions');
  });

  it('denies a DRIVER on an ADMIN route', async () => {
    reflector.getAllAndOverride.mockReturnValue([UserRole.ADMIN]);
    await expect(guard.canActivate(context(UserRole.DRIVER))).rejects.toThrow('Insufficient permissions');
  });
});
