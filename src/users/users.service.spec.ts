import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from './users.service';
import { UserRole } from '../auth/roles';

describe('UsersService synchronization', () => {
  const role = { id: 'role-customer', name: UserRole.CUSTOMER };
  const profile = {
    id: 'a69e6af2-5d7b-4df7-8a76-ab34ead9ee4b',
    email: 'person@example.com',
    full_name: 'Person',
    phone: null,
    roles: role,
  };
  const prisma = {
    db: {
      roles: { upsert: jest.fn().mockResolvedValue(role) },
      public_users: { upsert: jest.fn().mockResolvedValue(profile) },
    },
  };
  const service = new UsersService(prisma as unknown as PrismaService, {} as ConfigService);

  beforeEach(() => jest.clearAllMocks());

  it('creates a customer profile from the verified identity', async () => {
    await expect(service.synchronize({ id: profile.id, email: profile.email, fullName: 'Person', phone: null }))
      .resolves.toEqual({ id: profile.id, email: profile.email, fullName: 'Person', phone: null, role: UserRole.CUSTOMER });
    expect(prisma.db.public_users.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: profile.id },
      create: expect.objectContaining({ id: profile.id, role_id: role.id }),
      update: {},
    }));
  });

  it('preserves the database role and profile on repeated synchronization', async () => {
    prisma.db.public_users.upsert.mockResolvedValue({ ...profile, phone: '123', roles: { id: 'role-admin', name: UserRole.ADMIN } });
    await expect(service.synchronize({ id: profile.id, email: 'new@example.com', fullName: 'Changed', phone: null }))
      .resolves.toMatchObject({ role: UserRole.ADMIN, phone: '123' });
    expect(prisma.db.public_users.upsert).toHaveBeenCalledWith(expect.objectContaining({ update: {} }));
  });
});
