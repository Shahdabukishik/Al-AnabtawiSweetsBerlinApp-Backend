import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { AdminController, AccountantController } from './staff.controller';
import { StaffService } from './staff.service';
@Module({ imports: [AuthModule, PrismaModule], controllers: [AdminController, AccountantController], providers: [StaffService] })
export class StaffModule {}
