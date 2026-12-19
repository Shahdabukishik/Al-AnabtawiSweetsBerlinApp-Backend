import { NotFoundException } from '@nestjs/common';
import { AddressesService } from './addresses.service';

describe('AddressesService', () => {
  const tx = {
    $queryRaw: jest.fn(),
    customer_addresses: {
      count: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
    },
  };
  const prisma = { db: { ...tx, $transaction: jest.fn() } };
  let service: AddressesService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.db.$transaction.mockImplementation(
      (callback: (client: typeof tx) => unknown) => callback(tx),
    );
    service = new AddressesService(prisma as never);
  });

  const address = (id: string, isDefault: boolean) => ({
    id,
    label: 'Home',
    address_line: 'Alexanderplatz 10',
    city: 'Berlin',
    additional_details: null,
    is_default: isDefault,
    created_at: new Date('2026-01-01T00:00:00Z'),
    updated_at: new Date('2026-01-01T00:00:00Z'),
  });

  it('makes a customer’s first address default even when false was requested', async () => {
    tx.customer_addresses.count.mockResolvedValue(0);
    tx.customer_addresses.create.mockResolvedValue(address('address-1', true));
    const result = await service.create('customer-1', {
      addressLine: 'Alexanderplatz 10',
      city: 'Berlin',
      isDefault: false,
    });
    expect(result.isDefault).toBe(true);
    expect(tx.customer_addresses.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ is_default: true }),
      }),
    );
  });

  it('preserves an existing default when another address omits isDefault', async () => {
    tx.customer_addresses.count.mockResolvedValue(1);
    tx.customer_addresses.create.mockResolvedValue(address('address-2', false));
    await service.create('customer-1', {
      addressLine: 'Friedrichstraße 20',
      city: 'Berlin',
    });
    expect(tx.customer_addresses.updateMany).not.toHaveBeenCalled();
    expect(tx.customer_addresses.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ is_default: false }),
      }),
    );
  });

  it('promotes the oldest remaining address after deleting the default', async () => {
    tx.customer_addresses.findFirst
      .mockResolvedValueOnce({ id: 'address-1', is_default: true })
      .mockResolvedValueOnce({ id: 'address-2' });
    await service.remove('customer-1', 'address-1');
    expect(tx.customer_addresses.findFirst).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      }),
    );
    expect(tx.customer_addresses.update).toHaveBeenCalledWith({
      where: { id: 'address-2' },
      data: { is_default: true },
    });
  });

  it('hides addresses owned by other customers', async () => {
    tx.customer_addresses.findFirst.mockResolvedValue(null);
    await expect(
      service.findOne('customer-1', 'address-2'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
