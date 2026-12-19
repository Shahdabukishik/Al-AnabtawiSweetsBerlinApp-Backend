import { Injectable, NotFoundException } from '@nestjs/common';
import type { ApplicationUser } from './auth.types';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<ApplicationUser> {
    const user = await this.prisma.db.public_users.findUnique({
      where: { id },
      include: { roles: true },
    });

    if (!user) {
      throw new NotFoundException('Application user not found. Please sync first.');
    }

    return {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      phone: user.phone,
      role: user.roles.name as ApplicationUser['role'],
    };
  }
}
