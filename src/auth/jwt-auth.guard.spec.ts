import { JwtAuthGuard } from './jwt-auth.guard';
import { SupabaseJwtStrategy } from './supabase-jwt.strategy';

describe('JwtAuthGuard', () => {
  it('validates the bearer JWT and does not load or synchronize a user profile', async () => {
    const identity = { id: 'a69e6af2-5d7b-4df7-8a76-ab34ead9ee4b', email: 'user@example.com', fullName: null, phone: null };
    const strategy = { verify: jest.fn().mockResolvedValue(identity) };
    const request = { headers: { authorization: 'Bearer access-token' } };
    const context = { switchToHttp: () => ({ getRequest: () => request }) };
    const guard = new JwtAuthGuard(strategy as unknown as SupabaseJwtStrategy);

    await expect(guard.canActivate(context as never)).resolves.toBe(true);
    expect(strategy.verify).toHaveBeenCalledWith('access-token');
    expect(request).toHaveProperty('authIdentity', identity);
    expect(request).not.toHaveProperty('user');
  });
});
