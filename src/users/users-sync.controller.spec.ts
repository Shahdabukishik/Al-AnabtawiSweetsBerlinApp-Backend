import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SupabaseJwtStrategy } from '../auth/supabase-jwt.strategy';
import { UsersService } from './users.service';
import { UsersSyncController } from './users-sync.controller';

describe('Explicit user synchronization route', () => {
  let app: INestApplication;
  const identity = { id: 'a69e6af2-5d7b-4df7-8a76-ab34ead9ee4b', email: 'person@example.com', fullName: 'Person', phone: null };
  const profile = { ...identity, role: 'CUSTOMER' };
  const strategy = { verify: jest.fn().mockResolvedValue(identity) };
  const users = { synchronize: jest.fn().mockResolvedValue(profile) };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [UsersSyncController],
      providers: [JwtAuthGuard, { provide: SupabaseJwtStrategy, useValue: strategy }, { provide: UsersService, useValue: users }],
    }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => app.close());

  it('keeps POST /auth/sync explicit, authenticated, and identity sourced from the JWT', async () => {
    await request(app.getHttpServer()).post('/api/v1/auth/sync').expect(401);
    await request(app.getHttpServer())
      .post('/api/v1/auth/sync')
      .set('Authorization', 'Bearer valid-token')
      .send({ userId: 'attacker-id', role: 'ADMIN' })
      .expect(200, profile);
    expect(users.synchronize).toHaveBeenCalledWith(identity);
  });
});
