import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthService } from '../auth/auth.service';
import { UserRole } from '../auth/roles';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

describe('Users routes', () => {
  let app: INestApplication;
  let role: string = UserRole.CUSTOMER;
  const profile = { id: 'a69e6af2-5d7b-4df7-8a76-ab34ead9ee4b', email: 'person@example.com', fullName: 'Person', phone: null, role: UserRole.CUSTOMER, createdAt: new Date('2026-12-18T12:00:00.000Z') };
  const users = {
    findMe: jest.fn().mockResolvedValue(profile),
    updateProfile: jest.fn().mockResolvedValue(profile),
    list: jest.fn().mockResolvedValue({ data: [profile], meta: { total: 1, page: 1, limit: 20, totalPages: 1 } }),
    findById: jest.fn().mockResolvedValue(profile),
    updateByAdmin: jest.fn().mockResolvedValue(profile),
    updateRole: jest.fn().mockResolvedValue({ ...profile, role: UserRole.EMPLOYEE }),
    deleteUser: jest.fn().mockResolvedValue(undefined),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [UsersService, RolesGuard, { provide: AuthService, useValue: { findById: async (id: string) => ({ id, role }) } }],
    })
      .overrideProvider(UsersService).useValue(users)
      .overrideGuard(JwtAuthGuard).useValue({ canActivate: (context: { switchToHttp: () => { getRequest: () => { authIdentity?: unknown } } }) => {
        context.switchToHttp().getRequest().authIdentity = { id: profile.id, email: profile.email, fullName: profile.fullName, phone: profile.phone };
        return true;
      } })
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  });

  afterAll(async () => app.close());
  beforeEach(() => { role = UserRole.CUSTOMER; jest.clearAllMocks(); });

  it('allows all roles to read and update their own profile', async () => {
    for (const userRole of Object.values(UserRole)) {
      role = userRole;
      await request(app.getHttpServer()).get('/api/v1/users/me').expect(200);
      await request(app.getHttpServer()).patch('/api/v1/users/me').send({ phone: null }).expect(200);
    }
    expect(users.findMe).toHaveBeenCalledTimes(5);
    expect(users.updateProfile).toHaveBeenCalledTimes(5);
  });

  it('rejects missing profile fields and unexpected properties', async () => {
    users.updateProfile.mockImplementation(async (_id, input) => {
      if (input.fullName === undefined && input.phone === undefined) throw new BadRequestException();
      return profile;
    });
    await request(app.getHttpServer()).patch('/api/v1/users/me').send({}).expect(400);
    await request(app.getHttpServer()).patch('/api/v1/users/me').send({ role: UserRole.ADMIN }).expect(400);
  });

  it('restricts the user list to admins and validates pagination/search filters', async () => {
    await request(app.getHttpServer()).get('/api/v1/users').expect(403);
    role = UserRole.ADMIN;
    await request(app.getHttpServer()).get('/api/v1/users?page=2&limit=10&search=person&role=CUSTOMER').expect(200);
    expect(users.list).toHaveBeenCalledWith(expect.objectContaining({ page: 2, limit: 10, search: 'person', role: UserRole.CUSTOMER }));
    await request(app.getHttpServer()).get('/api/v1/users?limit=101').expect(400);
  });

  it('supports admin profile read and update with UUID and input restrictions', async () => {
    role = UserRole.ADMIN;
    await request(app.getHttpServer()).get(`/api/v1/users/${profile.id}`).expect(200);
    await request(app.getHttpServer()).get('/api/v1/users/not-a-uuid').expect(400);
    await request(app.getHttpServer()).patch(`/api/v1/users/${profile.id}`).send({ fullName: 'Updated' }).expect(200);
    await request(app.getHttpServer()).patch(`/api/v1/users/${profile.id}`).send({ email: 'new@example.com' }).expect(400);
  });

  it('allows only admins to assign supported roles through the role route', async () => {
    await request(app.getHttpServer()).patch(`/api/v1/users/${profile.id}/role`).send({ role: UserRole.EMPLOYEE }).expect(403);
    role = UserRole.ADMIN;
    users.updateRole.mockImplementation(async (id, actorId) => {
      if (id === actorId) throw new BadRequestException();
      return { ...profile, role: UserRole.EMPLOYEE };
    });
    await request(app.getHttpServer()).patch(`/api/v1/users/${profile.id}/role`).send({ role: UserRole.EMPLOYEE }).expect(400);
    const otherId = 'b69e6af2-5d7b-4df7-8a76-ab34ead9ee4b';
    await request(app.getHttpServer()).patch(`/api/v1/users/${otherId}/role`).send({ role: UserRole.EMPLOYEE }).expect(200);
    await request(app.getHttpServer()).patch(`/api/v1/users/${profile.id}/role`).send({ role: 'OWNER' }).expect(400);
    expect(users.updateRole).toHaveBeenCalledWith(otherId, profile.id, { role: UserRole.EMPLOYEE });
  });

  it('restricts account deletion to admins', async () => {
    await request(app.getHttpServer()).delete(`/api/v1/users/${profile.id}`).expect(403);
    role = UserRole.ADMIN;
    await request(app.getHttpServer()).delete(`/api/v1/users/${profile.id}`).expect(200);
    expect(users.deleteUser).toHaveBeenCalledWith(profile.id, profile.id);
  });
});
