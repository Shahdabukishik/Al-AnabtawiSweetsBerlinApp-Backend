import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { DriverOrdersController, OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
@Module({ imports: [AuthModule, PrismaModule], controllers: [OrdersController, DriverOrdersController], providers: [OrdersService] })
export class OrdersModule {}
