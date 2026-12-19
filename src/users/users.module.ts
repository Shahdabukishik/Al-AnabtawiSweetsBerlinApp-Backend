import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { PrismaModule } from '../prisma/prisma.module';
import { UsersSyncController } from './users-sync.controller';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [UsersController, UsersSyncController],
  providers: [UsersService],
})
export class UsersModule {}
