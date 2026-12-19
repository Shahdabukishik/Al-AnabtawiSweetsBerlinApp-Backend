import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RolesGuard } from './roles.guard';
import { SupabaseJwtStrategy } from './supabase-jwt.strategy';
import { PrismaModule } from '../prisma/prisma.module';
import { OptionalJwtAuthGuard } from './optional-jwt-auth.guard';

@Module({
  imports: [PrismaModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    SupabaseJwtStrategy,
    JwtAuthGuard,
    RolesGuard,
    OptionalJwtAuthGuard,
  ],
  exports: [
    AuthService,
    JwtAuthGuard,
    RolesGuard,
    OptionalJwtAuthGuard,
    SupabaseJwtStrategy,
  ],
})
export class AuthModule {}
