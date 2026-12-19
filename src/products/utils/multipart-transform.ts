
import { BadRequestException } from '@nestjs/common';

export function parseMultipartBoolean(value: unknown): unknown {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }

  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;

  throw new BadRequestException('Invalid boolean value');
}

export function parseMultipartJson(value: unknown): unknown {
  if (typeof value !== 'string') return value;

  try {
    return JSON.parse(value);
  } catch {
    throw new BadRequestException('Invalid JSON field');
  }
}
