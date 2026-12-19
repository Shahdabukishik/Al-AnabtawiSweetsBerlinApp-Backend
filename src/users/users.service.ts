import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import type { ApplicationUser } from '../auth/auth.types';
import type { AuthenticatedIdentity } from '../auth/auth.types';
import { UserRole } from '../auth/roles';
import type { UpdateMyProfileDto } from './dto/update-my-profile.dto';
import type { UpdateUserRoleDto } from './dto/update-user-role.dto';
import type { QueryUsersDto } from './dto/query-users.dto';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async synchronize(identity: AuthenticatedIdentity): Promise<ApplicationUser> {
    try {
      const customerRole = await this.prisma.db.roles.upsert({
        where: { name: UserRole.CUSTOMER },
        create: { name: UserRole.CUSTOMER },
        update: {},
      });
      const user = await this.prisma.db.public_users.upsert({
        where: { id: identity.id },
        create: {
          id: identity.id,
          role_id: customerRole.id,
          email: identity.email,
          full_name: identity.fullName,
          phone: identity.phone,
        },
        update: {},
        include: { roles: true },
      });
      return {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        phone: user.phone,
        role: user.roles.name as ApplicationUser['role'],
      };
    } catch (error) {
      const details = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
      this.logger.error(`Failed to synchronize user ${identity.id}: ${details}`, error instanceof Error ? error.stack : undefined);
      throw new InternalServerErrorException('Unable to synchronize authenticated user');
    }
  }

  async findMe(id: string) {
    return this.findProfile(id);
  }

  async updateProfile(id: string, input: UpdateMyProfileDto) {
    this.assertUpdate(input);
    await this.findProfile(id);
    const data: { full_name?: string; phone?: string | null } = {};
    if (input.fullName !== undefined) data.full_name = input.fullName;
    if (input.phone !== undefined) data.phone = input.phone;
    const user = await this.prisma.db.public_users.update({ where: { id }, data, include: { roles: true } });
    return this.toProfile(user);
  }

  async list(query: QueryUsersDto) {
    const where = {
      ...(query.role ? { roles: { name: query.role } } : {}),
      ...(query.search ? {
        OR: [
          { full_name: { contains: query.search, mode: 'insensitive' as const } },
          { email: { contains: query.search, mode: 'insensitive' as const } },
          { phone: { contains: query.search, mode: 'insensitive' as const } },
        ],
      } : {}),
    };
    const [users, total] = await Promise.all([
      this.prisma.db.public_users.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy: { created_at: 'desc' },
        include: { roles: true },
      }),
      this.prisma.db.public_users.count({ where }),
    ]);
    return {
      data: users.map((user) => this.toProfile(user)),
      meta: { total, page: query.page, limit: query.limit, totalPages: Math.ceil(total / query.limit) },
    };
  }

  async findById(id: string) {
    return this.findProfile(id);
  }

  async updateByAdmin(id: string, input: UpdateMyProfileDto) {
    return this.updateProfile(id, input);
  }

  async updateRole(id: string, actorId: string, input: UpdateUserRoleDto) {
    if (id === actorId) throw new BadRequestException('Administrators cannot change their own role');
    await this.findProfile(id);
    const role = await this.prisma.db.roles.upsert({ where: { name: input.role }, create: { name: input.role }, update: {} });
    const user = await this.prisma.db.public_users.update({ where: { id }, data: { role_id: role.id }, include: { roles: true } });
    this.logger.warn(`User role changed for ${id} to ${input.role} by ${actorId}`);
    return this.toProfile(user);
  }

  async updateStatus(id: string, active: boolean) {
    await this.findProfile(id);
    const baseUrl = this.config.getOrThrow<string>('SUPABASE_URL').replace(/\/$/, '');
    const serviceKey = this.config.get<string>('SUPABASE_SERVICE_ROLE_KEY');
    if (!serviceKey) throw new ServiceUnavailableException('Account status management is not configured');
    let response: Response;
    try {
      response = await fetch(`${baseUrl}/auth/v1/admin/users/${encodeURIComponent(id)}`, { method: 'PUT', headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ban_duration: active ? 'none' : '876000h' }) });
    } catch { throw new ServiceUnavailableException('Unable to update the authentication account'); }
    if (response.status === 404) throw new NotFoundException('User not found');
    if (!response.ok) throw new InternalServerErrorException('Unable to update user account status');
    return { id, active };
  }

  async userOrders(id: string) {
    await this.findProfile(id);
    return { data: await this.prisma.db.orders.findMany({ where: { customer_id: id }, orderBy: { created_at: 'desc' }, include: { order_items: { include: { custom_plate_items: true } }, order_status_history: { orderBy: { created_at: 'asc' } } } }) };
  }

  async deleteUser(id: string, actorId: string): Promise<void> {
    const user = await this.findProfile(id);
    const orders = await this.prisma.db.orders.findMany({ where: { customer_id: id }, select: { id: true } });
    const baseUrl = this.config.getOrThrow<string>('SUPABASE_URL').replace(/\/$/, '');
    const serviceKey = this.config.get<string>('SUPABASE_SERVICE_ROLE_KEY');
    if (!serviceKey) throw new ServiceUnavailableException('Account deletion is not configured');
    let response: Response;
    try {
      response = await fetch(`${baseUrl}/auth/v1/admin/users/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
      });
    } catch {
      throw new ServiceUnavailableException('Unable to delete the authentication account');
    }
    if (response.status === 404) throw new NotFoundException('User not found');
    if (!response.ok) {
      this.logger.error(`Supabase account deletion failed for user ${id}: HTTP ${response.status}`);
      throw new InternalServerErrorException('Unable to delete user account');
    }
    if (orders.length) {
      try {
        await this.prisma.db.orders.updateMany({
          where: { id: { in: orders.map((order) => order.id) } },
          data: { customer_name: 'Deleted user', customer_phone: '', customer_email: null },
        });
      } catch {
        this.logger.error(`Order customer details could not be anonymized after deleting user ${id}`);
        throw new InternalServerErrorException('Account was deleted, but some order contact details could not be anonymized');
      }
    }
    // Supabase's auth.users -> public.users cascade removes the profile. Orders
    // and their line items/history remain; optional user references are nulled.
    // Their contact snapshots are anonymized immediately afterward. This is
    // not a distributed transaction: if this update fails, the account is
    // already deleted and the failure is reported for operator follow-up.
    this.logger.warn(`User account deleted for ${id} (${user.role}) by ${actorId}`);
  }

  private async findProfile(id: string) {
    const user = await this.prisma.db.public_users.findUnique({ where: { id }, include: { roles: true } });
    if (!user) throw new NotFoundException('User not found');
    return this.toProfile(user);
  }

  private toProfile(user: { id: string; email: string | null; full_name: string | null; phone: string | null; created_at: Date; roles: { name: string } }): ApplicationUser & { createdAt: Date } {
    return { id: user.id, email: user.email, fullName: user.full_name, phone: user.phone, role: user.roles.name as ApplicationUser['role'], createdAt: user.created_at };
  }

  private assertUpdate(input: UpdateMyProfileDto): void {
    if (input.fullName === undefined && input.phone === undefined) throw new BadRequestException('At least one profile field must be provided');
  }
}
