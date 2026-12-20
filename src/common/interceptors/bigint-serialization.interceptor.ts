import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { map, Observable } from 'rxjs';

@Injectable()
export class BigIntSerializationInterceptor implements NestInterceptor {
  intercept(
    _context: ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> {
    return next.handle().pipe(map(serializeBigInts));
  }
}

function serializeBigInts(value: unknown): unknown {
  if (typeof value === 'bigint') {
    return value.toString();
  }

  if (
    value === null ||
    typeof value !== 'object' ||
    value instanceof Date ||
    value instanceof Prisma.Decimal
  ) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map(serializeBigInts);
  }

  return Object.fromEntries(
    Object.entries(value).map(([key, nestedValue]) => [
      key,
      serializeBigInts(nestedValue),
    ]),
  );
}
