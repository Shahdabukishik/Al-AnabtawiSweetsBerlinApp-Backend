import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { CategoriesModule } from './categories/categories.module';
import { ProductsModule } from './products/products.module';
import { StorageModule } from './storage/storage.module';
import { CartModule } from './cart/cart.module';
import { AddressesModule } from './addresses/addresses.module';
import { OrdersModule } from './orders/orders.module';
import { ReviewsModule } from './reviews/reviews.module';
import { StaffModule } from './staff/staff.module';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnvironment }),
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'alanabtawi-backend',
    }),
    AuthModule,
    UsersModule,
    CategoriesModule,
    ProductsModule,
    StorageModule,
    CartModule,
    AddressesModule,
    OrdersModule,
    ReviewsModule,
    StaffModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

function validateEnvironment(environment: Record<string, string | undefined>) {
  const url = environment.SUPABASE_URL;
  if (!url) throw new Error('SUPABASE_URL is required');
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('SUPABASE_URL must be a valid URL');
  }
  if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost') {
    throw new Error('SUPABASE_URL must use HTTPS');
  }
  const issuer = environment.SUPABASE_JWT_ISSUER;
  if (issuer) {
    let parsedIssuer: URL;
    try {
      parsedIssuer = new URL(issuer);
    } catch {
      throw new Error('SUPABASE_JWT_ISSUER must be a valid URL');
    }
    if (
      parsedIssuer.protocol !== 'https:' &&
      parsedIssuer.hostname !== 'localhost'
    ) {
      throw new Error('SUPABASE_JWT_ISSUER must use HTTPS');
    }
  }
  return environment;
}
