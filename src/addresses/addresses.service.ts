import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateAddressDto } from './dto/create-address.dto';
import type { UpdateAddressDto } from './dto/update-address.dto';

type AddressRow = {
  id: string;
  label: string | null;
  address_line: string;
  city: string;
  additional_details: string | null;
  is_default: boolean;
  created_at: Date;
  updated_at: Date;
};

@Injectable()
export class AddressesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string) {
    const rows = await this.prisma.db.customer_addresses.findMany({
      where: { user_id: userId },
      orderBy: [{ is_default: 'desc' }, { created_at: 'asc' }, { id: 'asc' }],
      select: addressSelect,
    });
    return { data: rows.map(mapAddress) };
  }

  async findOne(userId: string, id: string) {
    const row = await this.prisma.db.customer_addresses.findFirst({
      where: { id, user_id: userId },
      select: addressSelect,
    });
    if (!row) throw new NotFoundException('Address not found');
    return mapAddress(row);
  }

  async create(userId: string, input: CreateAddressDto) {
    const row = await this.prisma.db.$transaction(async (tx) => {
      await this.lockCustomer(tx, userId);
      const count = await tx.customer_addresses.count({
        where: { user_id: userId },
      });
      const makeDefault = count === 0 || input.isDefault === true;
      if (makeDefault)
        await tx.customer_addresses.updateMany({
          where: { user_id: userId, is_default: true },
          data: { is_default: false },
        });
      return tx.customer_addresses.create({
        data: {
          user_id: userId,
          label: input.label,
          address_line: input.addressLine,
          city: input.city,
          additional_details: input.additionalDetails,
          is_default: makeDefault,
        },
        select: addressSelect,
      });
    });
    return mapAddress(row);
  }

  async update(userId: string, id: string, input: UpdateAddressDto) {
    const row = await this.prisma.db.$transaction(async (tx) => {
      await this.lockCustomer(tx, userId);
      const owned = await tx.customer_addresses.findFirst({
        where: { id, user_id: userId },
        select: { id: true },
      });
      if (!owned) throw new NotFoundException('Address not found');
      if (input.isDefault === true)
        await tx.customer_addresses.updateMany({
          where: { user_id: userId, is_default: true },
          data: { is_default: false },
        });
      return tx.customer_addresses.update({
        where: { id },
        data: {
          ...(input.label !== undefined ? { label: input.label } : {}),
          ...(input.addressLine !== undefined
            ? { address_line: input.addressLine }
            : {}),
          ...(input.city !== undefined ? { city: input.city } : {}),
          ...(input.additionalDetails !== undefined
            ? { additional_details: input.additionalDetails }
            : {}),
          ...(input.isDefault !== undefined
            ? { is_default: input.isDefault }
            : {}),
        },
        select: addressSelect,
      });
    });
    return mapAddress(row);
  }

  async remove(userId: string, id: string) {
    await this.prisma.db.$transaction(async (tx) => {
      await this.lockCustomer(tx, userId);
      const row = await tx.customer_addresses.findFirst({
        where: { id, user_id: userId },
        select: { id: true, is_default: true },
      });
      if (!row) throw new NotFoundException('Address not found');
      await tx.customer_addresses.delete({ where: { id } });
      if (row.is_default) {
        const oldest = await tx.customer_addresses.findFirst({
          where: { user_id: userId },
          orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
          select: { id: true },
        });
        if (oldest)
          await tx.customer_addresses.update({
            where: { id: oldest.id },
            data: { is_default: true },
          });
      }
    });
    return { message: 'Address deleted successfully' };
  }

  /** Resolves and validates checkout delivery data without trusting saved-address details from the client. */
  async resolveDelivery(
    userId: string | null,
    delivery: {
      addressId?: string;
      address?: {
        addressLine: string;
        city: string;
        additionalDetails?: string;
      };
      saveAddress?: boolean;
      label?: string;
    },
  ) {
    if (delivery.addressId) {
      if (!userId) throw new NotFoundException('Address not found');
      const address = await this.prisma.db.customer_addresses.findFirst({
        where: { id: delivery.addressId, user_id: userId },
        select: { address_line: true, city: true, additional_details: true },
      });
      if (!address) throw new NotFoundException('Address not found');
      return {
        addressLine: address.address_line,
        city: address.city,
        additionalDetails: address.additional_details,
      };
    }
    if (!delivery.address)
      throw new NotFoundException('Delivery address is required');
    return {
      addressLine: delivery.address.addressLine,
      city: delivery.address.city,
      additionalDetails: delivery.address.additionalDetails ?? null,
    };
  }

  private async lockCustomer(tx: Prisma.TransactionClient, userId: string) {
    await tx.$queryRaw`SELECT id FROM public.users WHERE id = ${userId}::uuid FOR UPDATE`;
  }
}

const addressSelect = {
  id: true,
  label: true,
  address_line: true,
  city: true,
  additional_details: true,
  is_default: true,
  created_at: true,
  updated_at: true,
} as const;
function mapAddress(row: AddressRow) {
  return {
    id: row.id,
    label: row.label,
    addressLine: row.address_line,
    city: row.city,
    additionalDetails: row.additional_details,
    isDefault: row.is_default,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
