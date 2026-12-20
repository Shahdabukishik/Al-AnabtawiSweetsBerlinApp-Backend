import {
  CallHandler,
  ExecutionContext,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '../../generated/prisma/client';
import request from 'supertest';
import { lastValueFrom, of } from 'rxjs';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../../auth/optional-jwt-auth.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { OrdersController } from '../../orders/orders.controller';
import { OrdersService } from '../../orders/orders.service';
import { BigIntSerializationInterceptor } from './bigint-serialization.interceptor';

describe('BigIntSerializationInterceptor', () => {
  const interceptor = new BigIntSerializationInterceptor();

  async function serialize(value: unknown): Promise<unknown> {
    const handler: CallHandler = { handle: () => of(value) };
    return lastValueFrom(
      interceptor.intercept({} as ExecutionContext, handler),
    );
  }

  it('serializes a top-level BigInt as a string', async () => {
    await expect(serialize(9007199254740993n)).resolves.toBe(
      '9007199254740993',
    );
  });

  it('serializes nested BigInts in objects and arrays without mutating input', async () => {
    const response = {
      order: {
        order_number: 9007199254740993n,
        values: [1n, 2n],
        items: [{ id: 1n }, { id: 2n }],
      },
    };

    await expect(serialize(response)).resolves.toEqual({
      order: {
        order_number: '9007199254740993',
        values: ['1', '2'],
        items: [{ id: '1' }, { id: '2' }],
      },
    });
    expect(response.order.order_number).toBe(9007199254740993n);
    expect(response.order.items[0].id).toBe(1n);
  });

  it('preserves Date and Prisma Decimal instances', async () => {
    const createdAt = new Date('2026-12-20T00:00:00.000Z');
    const total = new Prisma.Decimal('12.34');
    const result = await serialize({ createdAt, total });

    expect(result).toEqual({ createdAt, total });
    expect((result as { createdAt: Date }).createdAt).toBe(createdAt);
    expect((result as { total: Prisma.Decimal }).total).toBe(total);
  });

  it('serializes BigInt order numbers in the orders list endpoint response', async () => {
    const response = {
      data: [
        {
          order_number: 42n,
          created_at: new Date('2026-12-20T00:00:00.000Z'),
          order_items: [{ custom_plate_items: [{ id: 7n }] }],
        },
      ],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    };
    const orders = { list: jest.fn().mockResolvedValue(response) };
    const module = await Test.createTestingModule({
      controllers: [OrdersController],
      providers: [{ provide: OrdersService, useValue: orders }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(OptionalJwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    const app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalInterceptors(interceptor);
    await app.init();

    try {
      const result = await request(app.getHttpServer())
        .get('/api/v1/orders?page=1&limit=20')
        .expect(200);

      expect(result.body.data[0]).toEqual({
        order_number: '42',
        created_at: response.data[0].created_at.toISOString(),
        order_items: [{ custom_plate_items: [{ id: '7' }] }],
      });
      expect(() => JSON.stringify(result.body)).not.toThrow();
    } finally {
      await app.close();
    }
  });
});
