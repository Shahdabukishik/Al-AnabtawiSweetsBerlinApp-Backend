import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { AuthenticatedIdentity } from './auth.types';

@Injectable()
export class SupabaseJwtStrategy {
  private readonly issuer: string;
  private readonly jwks: ReturnType<typeof createRemoteJWKSet>;
  private readonly legacySecret?: Uint8Array;
  private readonly audience = 'authenticated';

  constructor(config: ConfigService) {
    const baseUrl = config.getOrThrow<string>('SUPABASE_URL').replace(/\/$/, '');
    this.issuer = config.get<string>('SUPABASE_JWT_ISSUER') ?? `${baseUrl}/auth/v1`;
    this.jwks = createRemoteJWKSet(new URL(`${baseUrl}/auth/v1/.well-known/jwks.json`));
    const secret = config.get<string>('SUPABASE_JWT_SECRET');
    this.legacySecret = secret ? new TextEncoder().encode(secret) : undefined;
  }

  async verify(token: string): Promise<AuthenticatedIdentity> {
    try {
      const header = JSON.parse(Buffer.from(token.split('.')[0] ?? '', 'base64url').toString()) as { alg?: string };
      const key = header.alg === 'HS256' ? this.legacySecret : this.jwks;
      if (!key) throw new Error('Legacy HS256 key is not configured');
      if (header.alg !== 'HS256' && header.alg !== 'ES256' && header.alg !== 'RS256') {
        throw new Error('Unsupported signing algorithm');
      }
      const { payload } = await jwtVerify(token, key, {
        issuer: this.issuer,
        audience: this.audience,
        algorithms: [header.alg],
      });
      if (typeof payload.exp !== 'number' || typeof payload.iat !== 'number') {
        throw new Error('Missing token timing claims');
      }
      if (typeof payload.sub !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(payload.sub)) {
        throw new Error('Missing or invalid subject');
      }
      const metadata = payload.user_metadata as Record<string, unknown> | undefined;
      return {
        id: payload.sub,
        email: typeof payload.email === 'string' ? payload.email : null,
        fullName: typeof metadata?.full_name === 'string' ? metadata.full_name : null,
        phone: typeof metadata?.phone === 'string' ? metadata.phone : null,
      };
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
  }
}
