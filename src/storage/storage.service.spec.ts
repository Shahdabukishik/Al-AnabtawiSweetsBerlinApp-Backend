import { BadRequestException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { StorageService } from './storage.service';

describe('StorageService', () => {
  const config = {
    getOrThrow: jest.fn(() => 'https://project.supabase.co'),
    get: jest.fn((key: string) => key === 'SUPABASE_SERVICE_ROLE_KEY' ? 'service-key' : undefined),
  } as unknown as ConfigService;
  let service: StorageService;

  beforeEach(() => { service = new StorageService(config); });

  it('accepts legacy root images and managed product images', () => {
    expect(() => service.assertProductImageUrl('https://project.supabase.co/storage/v1/object/public/product-images/cake.jpg')).not.toThrow();
    expect(() => service.assertProductImageUrl('https://project.supabase.co/storage/v1/object/public/product-images/products/cake.webp')).not.toThrow();
    expect(() => service.assertProductImageUrl('https://other.example/cake.webp')).toThrow(BadRequestException);
    expect(() => service.assertProductImageUrl('https://project.supabase.co/storage/v1/object/public/product-images/avatars/cake.webp')).toThrow(BadRequestException);
    expect(() => service.assertProductImageUrl('https://project.supabase.co/storage/v1/object/public/product-images/products/%2e%2e%2Favatar.webp')).toThrow(BadRequestException);
  });

  it('uploads image bytes directly to a unique product path', async () => {
    const fetchMock = jest.fn().mockResolvedValue({ ok: true });
    const originalFetch = global.fetch;
    global.fetch = fetchMock;
    try {
      const result = await service.uploadProductImage({ originalname: 'cake.webp', mimetype: 'image/webp', buffer: Buffer.from('image') } as Express.Multer.File);
      expect(result.path).toMatch(/^products\/[0-9a-f-]+\.webp$/);
      expect(result.publicUrl).toContain(`/storage/v1/object/public/product-images/${result.path}`);
      expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining(`/storage/v1/object/product-images/${result.path}`), expect.objectContaining({ method: 'POST', headers: expect.objectContaining({ 'Content-Type': 'image/webp', 'x-upsert': 'false' }) }));
      await expect(service.uploadProductImage({ originalname: 'cake.webp', mimetype: 'image/png', buffer: Buffer.from('image') } as Express.Multer.File)).rejects.toThrow(BadRequestException);
    } finally { global.fetch = originalFetch; }
  });
});
