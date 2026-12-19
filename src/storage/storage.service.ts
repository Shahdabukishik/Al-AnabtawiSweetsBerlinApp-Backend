
import {
  Injectable,
  InternalServerErrorException,
  Logger,
  ServiceUnavailableException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { extname } from 'node:path';

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);

  constructor(private readonly config: ConfigService) {}

  private get bucket(): string {
    return (
      this.config.get<string>('SUPABASE_PRODUCT_IMAGES_BUCKET') ??
      'product-images'
    );
  }

  private get baseUrl(): string {
    return this.config.getOrThrow<string>('SUPABASE_URL').replace(/\/$/, '');
  }

  private get key(): string {
    const key = this.config.get<string>('SUPABASE_SERVICE_ROLE_KEY');

    if (!key) {
      throw new ServiceUnavailableException(
        'Product image storage is not configured',
      );
    }

    return key;
  }

  private readonly allowedTypes: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
  };

  async uploadProductImage(file: Express.Multer.File) {
    if (!file || !file.buffer?.length) {
      throw new BadRequestException('Product image is empty');
    }

    const extension = extname(file.originalname).toLowerCase();

    if (this.allowedTypes[extension] !== file.mimetype) {
      throw new BadRequestException(
        'File extension and image content type must match',
      );
    }

    const path = `products/${randomUUID()}${extension}`;

    const endpoint =
      `${this.baseUrl}/storage/v1/object/` +
      `${encodeURIComponent(this.bucket)}/${path
        .split('/')
        .map(encodeURIComponent)
        .join('/')}`;

    let response: Response;

    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          apikey: this.key,
          Authorization: `Bearer ${this.key}`,
          'Content-Type': file.mimetype,
          'x-upsert': 'false',
        },
        body: new Uint8Array(file.buffer),
      });
    } catch {
      throw new ServiceUnavailableException(
        'Unable to connect to product image storage',
      );
    }

    if (!response.ok) {
      const error = await response.text().catch(() => '');

      this.logger.error(
        `Product image upload failed: HTTP ${response.status} ${error}`,
      );

      if (response.status === 413) {
        throw new BadRequestException(
          'Image exceeds the storage size limit',
        );
      }

      if (response.status === 400 || response.status === 413) {
        throw new BadRequestException(
          'Supabase rejected the product image',
        );
      }

      throw new InternalServerErrorException(
        'Unable to upload product image',
      );
    }

    return {
      path,
      publicUrl:
        `${this.baseUrl}/storage/v1/object/public/` +
        `${encodeURIComponent(this.bucket)}/${path}`,
    };
  }

  assertProductImageUrl(
    imageUrl: string | null | undefined,
  ): void {
    if (imageUrl == null) return;

    try {
      const url = new URL(imageUrl);
      const prefix = `/storage/v1/object/public/${this.bucket}/`;
      const path = decodeURIComponent(url.pathname);

      const file = path.startsWith(prefix)
        ? path.slice(prefix.length)
        : '';

      const validPath =
        file.length > 0 &&
        !file.includes('..') &&
        !file.includes('\\') &&
        /\.(jpe?g|png|webp)$/i.test(file) &&
        (
          !file.includes('/') ||
          /^products\/[^/]+$/i.test(file)
        );

      if (
        url.origin !== new URL(this.baseUrl).origin ||
        !validPath ||
        url.search ||
        url.hash
      ) {
        throw new Error();
      }
    } catch {
      throw new BadRequestException(
        'imageUrl must reference an image in the product image bucket',
      );
    }
  }

  async removeProductImage(
    imageUrl: string | null | undefined,
  ): Promise<void> {
    if (!imageUrl) return;

    try {
      this.assertProductImageUrl(imageUrl);
    } catch {
      return;
    }

    const path = decodeURIComponent(new URL(imageUrl).pathname)
      .split(`/object/public/${this.bucket}/`)[1] ?? '';

    // Only delete images managed by this application.
    if (!path.startsWith('products/') || path.includes('..')) {
      return;
    }

    try {
      const response = await fetch(
        `${this.baseUrl}/storage/v1/object/${encodeURIComponent(this.bucket)}`,
        {
          method: 'DELETE',
          headers: {
            apikey: this.key,
            Authorization: `Bearer ${this.key}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            prefixes: [path],
          }),
        },
      );

      if (!response.ok) {
        this.logger.error(
          `Unable to delete product image ${path}: HTTP ${response.status}`,
        );
      }
    } catch (error) {
      this.logger.error(
        `Unable to delete product image ${path}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
}
