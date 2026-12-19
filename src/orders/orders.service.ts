import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { delivery_status, fulfillment_type } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CartService } from '../cart/cart.service';
import type { CheckoutDto } from './dto/checkout.dto';
import { OrderListQueryDto } from './dto/order-management.dto';
import type { DriverOrdersQueryDto, OrderActivityQueryDto, UpdateDeliveryStatusDto, UpdateOrderDto } from './dto/order-management.dto';

const includeOrder = { order_items: { include: { custom_plate_items: true } }, customer_addresses: true } as const;
@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService, private readonly cart: CartService) {}

  async checkout(userId: string | null, input: CheckoutDto) {
    if (input.idempotencyKey) {
      const old = await this.prisma.db.orders.findUnique({ where: { idempotency_key: input.idempotencyKey }, include: includeOrder });
      if (old) {
        if (old.customer_id !== userId) throw new BadRequestException('Idempotency key has already been used');
        return old;
      }
    }
    let cartRows: any[] = [];
    if (userId) {
      const cart = await this.prisma.db.carts.findUnique({ where: { user_id: userId }, include: { cart_items: { include: { product_variants: { include: { products: true } }, custom_plate_items: { include: { products: true, product_variants: true } } } } } });
      cartRows = (cart?.cart_items ?? []).filter((item) => item.is_selected_for_checkout);
    } else {
      if (!input.items?.length) throw new BadRequestException('Guest checkout requires at least one item');
      cartRows = await Promise.all(input.items.map(async (item) => {
        const variant = await this.prisma.db.product_variants.findUnique({ where: { id: item.variantId }, include: { products: true } });
        if (!variant || variant.product_id !== item.productId || variant.products.visibility !== 'VISIBLE' || !variant.products.show_on_menu) throw new BadRequestException('Invalid or unavailable product variant');
        return { type: 'NORMAL', quantity: item.quantity, syrup_preference: 'STANDARD_SYRUP', product_variants: variant, custom_plate_items: [] };
      }));
    }
    if (!cartRows.length) throw new BadRequestException('Cart is empty');
    let address: { addressLine: string; city: string; postalCode: string | null; additionalDetails: string | null } | null = null;
    let addressId: string | null = null;
    if (input.orderType === fulfillment_type.DELIVERY) {
      if (input.addressId && userId) {
        const saved = await this.prisma.db.customer_addresses.findFirst({ where: { id: input.addressId, user_id: userId } });
        if (!saved) throw new NotFoundException('Address not found');
        addressId = saved.id;
        address = { addressLine: saved.address_line, city: saved.city, postalCode: saved.postal_code, additionalDetails: saved.additional_details };
      } else {
        if (!input.address) throw new BadRequestException('Delivery address is required');
        address = { addressLine: input.address.addressLine, city: input.address.city, postalCode: input.address.postalCode ?? null, additionalDetails: input.address.additionalDetails ?? null };
      }
    }
    const feeSetting = await this.prisma.db.order_settings.findUnique({ where: { id: 1 } });
    if (input.orderType === fulfillment_type.DELIVERY && !feeSetting) throw new BadRequestException('Delivery fee is not configured');
    const prepared = cartRows.map((row) => this.prepareItem(row));
    const subtotal = prepared.reduce((sum, item) => sum + item.subtotal, 0);
    const fee = input.orderType === fulfillment_type.DELIVERY ? Number(feeSetting!.delivery_fee.toString()) : 0;
    const order = await this.prisma.db.$transaction(async (tx) => {
      if (userId && input.orderType === fulfillment_type.DELIVERY && input.address && !input.addressId) {
        const count = await tx.customer_addresses.count({ where: { user_id: userId } });
        const saved = await tx.customer_addresses.create({ data: { user_id: userId, label: input.addressLabel, address_line: input.address.addressLine, city: input.address.city, postal_code: input.address.postalCode, additional_details: input.address.additionalDetails, is_default: count === 0 } });
        addressId = saved.id;
      }
      const created = await tx.orders.create({ data: { customer_id: userId, created_by_id: userId, customer_name: input.customerName, customer_phone: input.customerPhone, fulfillment_type: input.orderType, payment_method: input.paymentMethod, address_id: addressId, delivery_address: address?.addressLine, delivery_city: address?.city, delivery_postal_code: address?.postalCode, delivery_additional_details: address?.additionalDetails, subtotal, delivery_fee: fee, total: subtotal + fee, ...(input.idempotencyKey ? { idempotency_key: input.idempotencyKey } : {}), order_items: { create: prepared.map((item) => ({ product_id: item.productId, variant_id: item.variantId, product_name_en: item.nameEn, product_name_de: item.nameDe, variant_size: item.size, unit_price: item.unitPrice, quantity: item.quantity, subtotal: item.subtotal, type: item.type as any, syrup_preference: item.syrup as any, custom_plate_items: { create: item.components } })) } }, include: includeOrder });
      await tx.order_activity.create({ data: { order_id: created.id, actor_id: userId, actor_role: userId ? 'CUSTOMER' : null, activity_type: 'ORDER_CREATED', new_value: { orderType: input.orderType, paymentMethod: input.paymentMethod, total: subtotal + fee }, description: 'Order created at checkout' } });
      if (userId) await tx.cart_items.deleteMany({ where: { carts: { user_id: userId } } });
      return created;
    });
    return order;
  }

  private prepareItem(row: any) {
    if (row.type === 'CUSTOM_PLATE') {
      const components = row.custom_plate_items.map((x: any) => ({ product_id: x.product_id, variant_id: x.variant_id, product_name_en: x.products.name_en, product_name_de: x.products.name_de, variant_size: x.product_variants.size, unit_price: x.product_variants.price }));
      const price = components.reduce((n: number, x: any) => n + Number(x.unit_price.toString()), 0);
      return { productId: null, variantId: null, nameEn: 'Custom Sweet Plate', nameDe: 'Individuelle Süßigkeitenplatte', size: 'Custom', unitPrice: price, quantity: 1, subtotal: price, type: 'CUSTOM_PLATE', syrup: row.syrup_preference, components };
    }
    const variant = row.product_variants;
    if (!variant || variant.products.visibility !== 'VISIBLE' || !variant.products.show_on_menu) throw new BadRequestException('Cart contains an unavailable product');
    const unitPrice = Number(variant.price.toString());
    return { productId: variant.product_id, variantId: variant.id, nameEn: variant.products.name_en, nameDe: variant.products.name_de, size: variant.size, unitPrice, quantity: row.quantity, subtotal: unitPrice * row.quantity, type: 'NORMAL', syrup: row.syrup_preference, components: [] };
  }

  async list(query: OrderListQueryDto = new OrderListQueryDto()) {
    const where: any = { ...(query.status ? { order_status: query.status } : {}), ...(query.type ? { fulfillment_type: query.type } : {}), ...(query.paymentMethod ? { payment_method: query.paymentMethod } : {}), ...(query.customerId ? { customer_id: query.customerId } : {}), ...(query.driverId ? { deliveries: { driver_id: query.driverId } } : {}), ...(query.deliveryStatus ? { deliveries: { ...(query.driverId ? { driver_id: query.driverId } : {}), status: query.deliveryStatus } } : {}), ...(query.startDate || query.endDate ? { created_at: { ...(query.startDate ? { gte: new Date(query.startDate) } : {}), ...(query.endDate ? { lte: new Date(query.endDate) } : {}) } } : {}) };
    const [data, total] = await Promise.all([this.prisma.db.orders.findMany({ where, skip: (query.page - 1) * query.limit, take: query.limit, orderBy: { created_at: 'desc' }, include: { ...includeOrder, users: { select: { id: true, full_name: true, phone: true, email: true } }, deliveries: { include: { users: { select: { id: true, full_name: true, phone: true, email: true } } } } } }), this.prisma.db.orders.count({ where })]);
    return { data, meta: { total, page: query.page, limit: query.limit, totalPages: Math.ceil(total / query.limit) } };
  }
  async find(id: string) { const row = await this.prisma.db.orders.findUnique({ where: { id }, include: { ...includeOrder, users: true, deliveries: { include: { users: true, delivery_status_history: { orderBy: { created_at: 'asc' }, include: { users: true } } } } } }); if (!row) throw new NotFoundException('Order not found'); return row; }
  async mine(userId: string) { return { data: await this.prisma.db.orders.findMany({ where: { customer_id: userId }, orderBy: { created_at: 'desc' }, include: includeOrder }) }; }
  async mineOne(userId: string, id: string) { const row = await this.prisma.db.orders.findFirst({ where: { id, customer_id: userId }, include: includeOrder }); if (!row) throw new NotFoundException('Order not found'); return row; }
  async reorder(userId: string, id: string) { return this.cart.reorder(userId, id); }
  async track(id: string, phone: string) { const row = await this.prisma.db.orders.findFirst({ where: { id, customer_phone: phone }, select: { id: true, customer_name: true, fulfillment_type: true, delivery_address: true, delivery_city: true, order_status: true, payment_method: true, subtotal: true, delivery_fee: true, total: true, created_at: true, order_items: { include: { custom_plate_items: true } } } }); if (!row) throw new NotFoundException('Order not found'); return row; }
  async status(id: string, status: any, actorId: string, actorRole = 'EMPLOYEE') { const current = await this.find(id); await this.prisma.db.$transaction(async tx => { await tx.orders.update({ where: { id }, data: { order_status: status, updated_by_id: actorId, ...(status === 'CANCELLED' ? { cancelled_at: new Date() } : {}) } }); await tx.order_status_history.create({ data: { order_id: id, old_status: current.order_status, new_status: status, changed_by: actorId } }); await this.activity(tx, id, actorId, actorRole, status === 'CANCELLED' ? 'ORDER_CANCELLED' : 'ORDER_STATUS_CHANGED', current.order_status, status); }); return this.find(id); }
  async cancel(id: string, actorId: string, actorRole = 'EMPLOYEE', reason?: string) { const current = await this.find(id); await this.prisma.db.$transaction(async tx => { await tx.orders.update({ where: { id }, data: { order_status: 'CANCELLED', cancelled_at: new Date(), cancellation_reason: reason, updated_by_id: actorId } }); await tx.order_status_history.create({ data: { order_id: id, old_status: current.order_status, new_status: 'CANCELLED', changed_by: actorId, note: reason } }); await this.activity(tx, id, actorId, actorRole, 'ORDER_CANCELLED', current.order_status, 'CANCELLED', reason); }); return this.find(id); }
  private async activity(tx: any, orderId: string, actorId: string | null, role: string | null, type: string, previousValue?: any, newValue?: any, description?: string) { return tx.order_activity.create({ data: { order_id: orderId, actor_id: actorId, actor_role: role, activity_type: type, previous_value: previousValue === undefined ? undefined : previousValue, new_value: newValue === undefined ? undefined : newValue, description } }); }
  async assignDriver(id: string, driverId: string, actorId: string, actorRole: string) {
    const order = await this.prisma.db.orders.findUnique({ where: { id }, include: { deliveries: true } }); if (!order) throw new NotFoundException('Order not found');
    if (order.fulfillment_type !== fulfillment_type.DELIVERY) throw new BadRequestException('Only delivery orders can be assigned');
    const driver = await this.prisma.db.public_users.findUnique({ where: { id: driverId }, include: { roles: true } }); if (!driver || driver.roles.name !== 'DRIVER') throw new BadRequestException('Selected user is not a driver');
    const previousDriverId = order.deliveries?.driver_id ?? null;
    await this.prisma.db.$transaction(async tx => { let deliveryId: string; if (order.deliveries) { const updated = await tx.deliveries.update({ where: { order_id: id }, data: { driver_id: driverId, status: delivery_status.ASSIGNED, assigned_at: new Date(), failure_reason: null } }); deliveryId = updated.id; } else { const created = await tx.deliveries.create({ data: { order_id: id, driver_id: driverId, status: delivery_status.ASSIGNED } }); deliveryId = created.id; } await tx.delivery_status_history.create({ data: { delivery_id: deliveryId, old_status: order.deliveries?.status ?? null, new_status: delivery_status.ASSIGNED, changed_by: actorId, reason: previousDriverId ? 'Driver reassigned' : 'Driver assigned' } }); await this.activity(tx, id, actorId, actorRole, previousDriverId ? 'DRIVER_REASSIGNED' : 'DRIVER_ASSIGNED', { driverId: previousDriverId }, { driverId }, previousDriverId ? 'Driver reassigned' : 'Driver assigned'); });
    return this.find(id);
  }
  async driverList(driverId: string, query: DriverOrdersQueryDto) { const where: any = { driver_id: driverId, ...(query.deliveryStatus ? { status: query.deliveryStatus } : {}), orders: { fulfillment_type: fulfillment_type.DELIVERY, ...(query.startDate || query.endDate ? { created_at: { ...(query.startDate ? { gte: new Date(query.startDate) } : {}), ...(query.endDate ? { lte: new Date(query.endDate) } : {}) } } : {}) } }; const [data, total] = await Promise.all([this.prisma.db.deliveries.findMany({ where, skip: (query.page - 1) * query.limit, take: query.limit, orderBy: { assigned_at: 'desc' }, include: { orders: { include: { ...includeOrder, users: { select: { id: true, full_name: true, phone: true } } } } } }), this.prisma.db.deliveries.count({ where })]); return { data: data.map(x => ({ ...x.orders, delivery_status: x.status, assigned_at: x.assigned_at })), meta: { total, page: query.page, limit: query.limit, totalPages: Math.ceil(total / query.limit) } }; }
  async driverFind(driverId: string, id: string) { const d = await this.prisma.db.deliveries.findFirst({ where: { order_id: id, driver_id: driverId }, include: { orders: { include: { ...includeOrder, users: { select: { id: true, full_name: true, phone: true } } } } } }); if (!d) throw new NotFoundException('Order not found'); return { ...d.orders, delivery_status: d.status, delivery_failure_reason: d.failure_reason }; }
  async updateDelivery(driverId: string, id: string, input: UpdateDeliveryStatusDto) {
    if (input.status === delivery_status.FAILED && !input.failureReason?.trim()) throw new BadRequestException('Failure reason is required');
    const existing = await this.prisma.db.deliveries.findFirst({ where: { order_id: id, driver_id: driverId } }); if (!existing) throw new NotFoundException('Order not found');
    const order = await this.prisma.db.orders.findUniqueOrThrow({ where: { id } });
    await this.prisma.db.$transaction(async tx => { await tx.deliveries.update({ where: { order_id: id }, data: { status: input.status, failure_reason: input.status === delivery_status.FAILED ? input.failureReason!.trim() : null, ...(input.status === delivery_status.PICKED_UP ? { picked_up_at: new Date() } : {}), ...(input.status === delivery_status.DELIVERED ? { delivered_at: new Date() } : {}) } }); await tx.delivery_status_history.create({ data: { delivery_id: existing.id, old_status: existing.status, new_status: input.status, changed_by: driverId, reason: input.status === delivery_status.FAILED ? input.failureReason!.trim() : null } }); await this.activity(tx, id, driverId, 'DRIVER', input.status === delivery_status.FAILED ? 'DELIVERY_FAILED' : 'DELIVERY_STATUS_CHANGED', existing.status, input.status, input.status === delivery_status.FAILED ? input.failureReason!.trim() : undefined); if (input.status === delivery_status.DELIVERED) { await tx.orders.update({ where: { id }, data: { order_status: 'COMPLETED' } }); await tx.order_status_history.create({ data: { order_id: id, old_status: order.order_status, new_status: 'COMPLETED', changed_by: driverId } }); await this.activity(tx, id, driverId, 'DRIVER', 'ORDER_STATUS_CHANGED', order.order_status, 'COMPLETED', 'Order completed after delivery'); } }); return this.driverFind(driverId, id);
  }
  async updateOrder(id: string, actorId: string, actorRole: string, input: UpdateOrderDto) {
    const old = await this.prisma.db.orders.findUnique({ where: { id }, include: { ...includeOrder, deliveries: true } }); if (!old) throw new NotFoundException('Order not found');
    const type = input.orderType ?? old.fulfillment_type;
    if (type === fulfillment_type.DELIVERY && !(input.deliveryAddress || old.delivery_address)) throw new BadRequestException('Delivery address is required');
    if (input.items && !input.items.length) throw new BadRequestException('At least one order item is required');
    const items = input.items?.map(i => ({ productId: i.productId, variantId: i.variantId, productNameEn: i.productNameEn, productNameDe: i.productNameDe, variantSize: i.variantSize, unitPrice: i.unitPrice, quantity: i.quantity, syrupPreference: i.syrupPreference, customPlateItems: i.customPlateItems, subtotal: i.unitPrice * i.quantity })); const subtotal = items ? items.reduce((sum, i) => sum + i.subtotal, 0) : Number(old.subtotal.toString());
    const fee = type === fulfillment_type.PICKUP ? 0 : input.deliveryFee ?? Number(old.delivery_fee.toString());
    const address = input.deliveryAddress;
    await this.prisma.db.$transaction(async tx => {
      const data: any = { updated_by_id: actorId, ...(input.customerName !== undefined ? { customer_name: input.customerName } : {}), ...(input.customerPhone !== undefined ? { customer_phone: input.customerPhone } : {}), fulfillment_type: type, ...(input.paymentMethod ? { payment_method: input.paymentMethod } : {}), subtotal, delivery_fee: fee, total: subtotal + fee, ...(address ? { delivery_address: address.street ?? address.addressLine, delivery_city: address.city, delivery_postal_code: address.postalCode ?? null, delivery_additional_details: address.additionalDetails ?? null, address_id: null } : {}) };
      if (type === fulfillment_type.PICKUP) Object.assign(data, { delivery_address: null, delivery_city: null, delivery_postal_code: null, delivery_additional_details: null, address_id: null });
      await tx.orders.update({ where: { id }, data });
      if (items) { await tx.order_items.deleteMany({ where: { order_id: id } }); for (const item of items) await tx.order_items.create({ data: { order_id: id, product_id: item.productId ?? null, variant_id: item.variantId ?? null, product_name_en: item.productNameEn, product_name_de: item.productNameDe, variant_size: item.variantSize, unit_price: item.unitPrice, quantity: item.quantity, subtotal: item.subtotal, syrup_preference: item.syrupPreference, type: item.customPlateItems?.length ? 'CUSTOM_PLATE' : 'NORMAL', custom_plate_items: { create: (item.customPlateItems ?? []).map(c => ({ product_id: c.productId ?? null, variant_id: c.variantId ?? null, product_name_en: c.productNameEn, product_name_de: c.productNameDe, variant_size: c.variantSize, unit_price: c.unitPrice })) } } }); }
      if (type === fulfillment_type.PICKUP && old.deliveries) { await tx.deliveries.update({ where: { order_id: id }, data: { driver_id: null, failure_reason: null } }); await this.activity(tx, id, actorId, actorRole, 'DRIVER_UNASSIGNED', { driverId: old.deliveries.driver_id }, null, 'Driver cleared because order changed to pickup'); }
      await this.activity(tx, id, actorId, actorRole, 'ORDER_EDITED', { customerName: old.customer_name, customerPhone: old.customer_phone, orderType: old.fulfillment_type, paymentMethod: old.payment_method, subtotal: Number(old.subtotal.toString()), deliveryFee: Number(old.delivery_fee.toString()), items: old.order_items }, input);
    }); return this.find(id);
  }
  async activityHistory(id: string, query: OrderActivityQueryDto) { const exists = await this.prisma.db.orders.findUnique({ where: { id }, select: { id: true } }); if (!exists) throw new NotFoundException('Order not found'); const where = { order_id: id, ...(query.activityType ? { activity_type: query.activityType } : {}) }; const [data, total] = await Promise.all([this.prisma.db.order_activity.findMany({ where, skip: (query.page - 1) * query.limit, take: query.limit, orderBy: { created_at: 'asc' }, include: { users: { select: { id: true, full_name: true, email: true, phone: true } } } }), this.prisma.db.order_activity.count({ where })]); return { data, meta: { total, page: query.page, limit: query.limit, totalPages: Math.ceil(total / query.limit) } }; }
  async fee() { const row = await this.prisma.db.order_settings.findUnique({ where: { id: 1 } }); if (!row) throw new NotFoundException('Delivery fee is not configured'); return { deliveryFee: Number(row.delivery_fee.toString()) }; }
  async updateFee(value: number) { if (!Number.isFinite(value) || value < 0) throw new BadRequestException('Invalid delivery fee'); const row = await this.prisma.db.order_settings.upsert({ where: { id: 1 }, create: { id: 1, delivery_fee: value }, update: { delivery_fee: value } }); return { deliveryFee: Number(row.delivery_fee.toString()) }; }
}
