import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import request from 'supertest';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { SupabaseJwtStrategy } from './supabase-jwt.strategy';

describe('Authentication routes', () => {
  let app: INestApplication;
  const profile = { id: 'a69e6af2-5d7b-4df7-8a76-ab34ead9ee4b', email: 'person@example.com', fullName: 'Person', phone: null, role: 'CUSTOMER' };
  const authService = { findById: jest.fn().mockResolvedValue(profile) };
  const strategy = { verify: jest.fn().mockResolvedValue({ id: profile.id, email: profile.email, fullName: 'Person', phone: null }) };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [JwtAuthGuard, { provide: AuthService, useValue: authService }, { provide: SupabaseJwtStrategy, useValue: strategy }],
    }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => app.close());

  it('requires a bearer token', async () => {
    await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);
  });

  it('returns the authenticated profile from GET /auth/me', async () => {
    await request(app.getHttpServer()).get('/api/v1/auth/me').set('Authorization', 'Bearer valid-token').expect(200, profile);
  });

  it('documents the versioned profile route with bearer security', () => {
    const document = SwaggerModule.createDocument(app, new DocumentBuilder().addBearerAuth().setVersion('1.0').build());
    expect(document.paths['/api/v1/auth/me']?.get?.security).toEqual([{ bearer: [] }]);
  });
});
