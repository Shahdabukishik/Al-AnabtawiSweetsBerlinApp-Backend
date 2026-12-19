import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

@Injectable()
export class PrismaService implements OnModuleDestroy {
  private client?: PrismaClient;

  constructor(private readonly config: ConfigService) {}

  get db(): PrismaClient {
    if (!this.client) {
      const connectionString = this.config.getOrThrow<string>('DATABASE_URL');
      this.client = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
    }
    return this.client;
  }

  async onModuleDestroy(): Promise<void> {
    await this.client?.$disconnect();
  }
}
