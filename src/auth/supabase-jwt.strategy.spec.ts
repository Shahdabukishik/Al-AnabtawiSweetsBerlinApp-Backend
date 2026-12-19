import { SignJWT } from 'jose';
import { SupabaseJwtStrategy } from './supabase-jwt.strategy';

const secret = new TextEncoder().encode('a-test-only-secret-that-is-long-enough');
const config = {
  getOrThrow: (key: string) => key === 'SUPABASE_URL' ? 'https://project.example' : undefined,
  get: (key: string) => key === 'SUPABASE_JWT_SECRET' ? new TextDecoder().decode(secret) : undefined,
};
const subject = 'a69e6af2-5d7b-4df7-8a76-ab34ead9ee4b';

async function token(overrides: { issuer?: string; audience?: string; expiration?: number | string; key?: Uint8Array } = {}) {
  return new SignJWT({ email: 'person@example.com', user_metadata: { full_name: 'Person' } })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(subject)
    .setIssuer(overrides.issuer ?? 'https://project.example/auth/v1')
    .setAudience(overrides.audience ?? 'authenticated')
    .setIssuedAt()
    .setExpirationTime(overrides.expiration ?? '2m')
    .sign(overrides.key ?? secret);
}

describe('SupabaseJwtStrategy', () => {
  const strategy = new SupabaseJwtStrategy(config as never);

  it('accepts a correctly signed Supabase access token and extracts identity', async () => {
    await expect(strategy.verify(await token())).resolves.toMatchObject({
      id: subject,
      email: 'person@example.com',
      fullName: 'Person',
    });
  });

  it('rejects malformed tokens', async () => {
    await expect(strategy.verify('not-a-jwt')).rejects.toThrow('Invalid or expired access token');
  });

  it('rejects invalid signatures', async () => {
    const invalid = await token({ key: new TextEncoder().encode('different long test secret') });
    await expect(strategy.verify(invalid)).rejects.toThrow('Invalid or expired access token');
  });

  it('rejects expired tokens', async () => {
    const expired = await token({ expiration: '1s' });
    await new Promise((resolve) => setTimeout(resolve, 1100));
    await expect(strategy.verify(expired)).rejects.toThrow('Invalid or expired access token');
  });

  it('rejects an incorrect issuer', async () => {
    await expect(strategy.verify(await token({ issuer: 'https://wrong.example/auth/v1' }))).rejects.toThrow('Invalid or expired access token');
  });

  it('rejects an incorrect audience', async () => {
    await expect(strategy.verify(await token({ audience: 'other' }))).rejects.toThrow('Invalid or expired access token');
  });
});
