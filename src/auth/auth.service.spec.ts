import { AuthService } from './auth.service';
import { UserRole } from './roles';

describe('AuthService', () => {
  const role = { id: 'role-customer', name: UserRole.CUSTOMER };
  const profile = {
    id: 'a69e6af2-5d7b-4df7-8a76-ab34ead9ee4b',
    email: 'person@example.com',
    full_name: 'Person',
    phone: null,
    roles: role,
  };
  const prisma = { db: { public_users: { findUnique: jest.fn().mockResolvedValue(profile) } } };
  const service = new AuthService(prisma as never);

  beforeEach(() => jest.clearAllMocks());

  it('loads the application role from the database', async () => {
    await expect(service.findById(profile.id)).resolves.toEqual({
      id: profile.id, email: profile.email, fullName: 'Person', phone: null, role: UserRole.CUSTOMER,
    });
    expect(prisma.db.public_users.findUnique).toHaveBeenCalledWith({
      where: { id: profile.id }, include: { roles: true },
    });
  });
});
