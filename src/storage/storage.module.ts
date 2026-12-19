import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { StorageService } from './storage.service';
@Module({ imports: [AuthModule], providers: [StorageService], exports: [StorageService] })
export class StorageModule {}
