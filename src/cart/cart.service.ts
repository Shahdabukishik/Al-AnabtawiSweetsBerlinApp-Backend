import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { syrup_preference } from '../generated/prisma/client';
import type { AddCartItemDto } from './dto/add-cart-item.dto';
import type { CustomPlateDto } from './dto/custom-plate.dto';

const cartInclude = { cart_items: { include: { product_variants: { include: { products: true } }, custom_plate_items: { include: { products: true, product_variants: true } } }, orderBy: { created_at: 'asc' as const } } };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: string) {
    const cart = await this.prisma.db.carts.findUnique({ where: { user_id: userId }, include: cartInclude });
    return this.mapCart(cart?.cart_items ?? []);
  }

  async add(userId: string, input: AddCartItemDto) {
    await this.assertPurchasable(input.productId, input.variantId);
    const cart = await this.ensureCart(this.prisma.db, userId);
    const existing = await this.prisma.db.cart_items.findFirst({ where: { cart_id: cart.id, product_variant_id: input.variantId, syrup_preference: input.syrupPreference, type: 'NORMAL' } });
    if (existing) await this.prisma.db.cart_items.update({ where: { id: existing.id }, data: { quantity: { increment: input.quantity } } });
    else await this.prisma.db.cart_items.create({ data: { cart_id: cart.id, product_variant_id: input.variantId, quantity: input.quantity, syrup_preference: input.syrupPreference } });
    return this.get(userId);
  }

  async addCustomPlate(userId: string, input: CustomPlateDto) {
    const items = await this.validatePlate(input);
    const cart = await this.ensureCart(this.prisma.db, userId);
    const created = await this.prisma.db.$transaction(async (tx) => tx.cart_items.create({
      data: { cart_id: cart.id, type: 'CUSTOM_PLATE', product_variant_id: null, quantity: 1, syrup_preference: input.syrupPreference, custom_plate_items: { create: items.map((item) => ({ product_id: item.productId, variant_id: item.variantId })) } },
      include: cartInclude.cart_items.include,
    }));
    return this.mapItem(created);
  }

  async updateCustomPlate(userId: string, itemId: string, input: CustomPlateDto) {
    const items = await this.validatePlate(input);
    const owned = await this.prisma.db.cart_items.findFirst({ where: { id: itemId, type: 'CUSTOM_PLATE', carts: { user_id: userId } }, select: { id: true } });
    if (!owned) throw new NotFoundException('Custom plate not found');
    const updated = await this.prisma.db.$transaction(async (tx) => {
      await tx.custom_plate_items.deleteMany({ where: { cart_item_id: itemId } });
      return tx.cart_items.update({ where: { id: itemId }, data: { syrup_preference: input.syrupPreference, custom_plate_items: { create: items.map((item) => ({ product_id: item.productId, variant_id: item.variantId })) } }, include: cartInclude.cart_items.include });
    });
    return this.mapItem(updated);
  }

  async deleteCustomPlate(userId: string, itemId: string) {
    const result = await this.prisma.db.cart_items.deleteMany({ where: { id: itemId, type: 'CUSTOM_PLATE', carts: { user_id: userId } } });
    if (!result.count) throw new NotFoundException('Custom plate not found');
    return { message: 'Custom plate deleted' };
  }

  async update(userId: string, itemId: string, quantity: number) {
    const result = await this.prisma.db.cart_items.updateMany({ where: { id: itemId, type: 'NORMAL', carts: { user_id: userId } }, data: { quantity } });
    if (!result.count) throw new NotFoundException('Cart item not found');
    return this.get(userId);
  }

  async removeItem(userId: string, itemId: string) {
    const result = await this.prisma.db.cart_items.deleteMany({ where: { id: itemId, carts: { user_id: userId } } });
    if (!result.count) throw new NotFoundException('Cart item not found');
    return { message: 'Cart item deleted' };
  }

  async clear(userId: string) {
    await this.prisma.db.cart_items.deleteMany({ where: { carts: { user_id: userId } } });
    return { message: 'Cart cleared' };
  }

  async merge(userId: string, items: { productId: unknown; variantId: unknown; quantity: unknown; syrupPreference?: unknown; type?: unknown; items?: unknown }[]) {
    const rejectedItems: { productId: unknown; variantId: unknown; reason: string }[] = [];
    for (const item of items) {
      if (item.type === 'CUSTOM_PLATE') {
        try {
          if (!Object.values(syrup_preference).includes(item.syrupPreference as syrup_preference) || !Array.isArray(item.items) || item.items.some((plateItem) => !plateItem || typeof plateItem !== 'object' || typeof (plateItem as { productId?: unknown }).productId !== 'string' || typeof (plateItem as { variantId?: unknown }).variantId !== 'string')) throw new BadRequestException();
          await this.addCustomPlate(userId, { syrupPreference: item.syrupPreference as syrup_preference, items: item.items as CustomPlateDto['items'] });
        } catch { rejectedItems.push({ productId: null, variantId: null, reason: 'INVALID_CUSTOM_PLATE' }); }
        continue;
      }
      const productId = item.productId, variantId = item.variantId;
      const reject = (reason: string) => rejectedItems.push({ productId, variantId, reason });
      if (typeof productId !== 'string' || !uuidPattern.test(productId) || typeof variantId !== 'string' || !uuidPattern.test(variantId)) { reject('INVALID_ID'); continue; }
      if (!Number.isSafeInteger(item.quantity) || (item.quantity as number) < 1) { reject('INVALID_QUANTITY'); continue; }
      if (!Object.values(syrup_preference).includes(item.syrupPreference as syrup_preference)) { reject('INVALID_SYRUP_PREFERENCE'); continue; }
      try { await this.assertPurchasable(productId, variantId); }
      catch { reject('PRODUCT_OR_VARIANT_UNAVAILABLE'); continue; }
      await this.add(userId, { productId, variantId, quantity: item.quantity as number, syrupPreference: item.syrupPreference as syrup_preference });
    }
    return { cart: await this.get(userId), rejectedItems };
  }

  private async validatePlate(input: CustomPlateDto) {
    if (!input.items?.length) throw new BadRequestException('A custom plate must contain at least one product');
    if (new Set(input.items.map(({ productId }) => productId)).size !== input.items.length) throw new BadRequestException('A product may only appear once in a custom plate');
    const variants = await this.prisma.db.product_variants.findMany({ where: { id: { in: input.items.map((item) => item.variantId) } }, include: { products: true } });
    for (const item of input.items) {
      const variant = variants.find((candidate) => candidate.id === item.variantId);
      if (!variant) throw new NotFoundException('Product variant not found');
      if (variant.product_id !== item.productId) throw new BadRequestException('Product variant does not belong to the specified product');
      if (variant.products.visibility !== 'VISIBLE' || !variant.products.show_on_menu) throw new BadRequestException('Product is unavailable for purchase');
    }
    if (variants.length !== input.items.length) throw new NotFoundException('Product or variant not found');
    return input.items;
  }

  private async assertPurchasable(productId: string, variantId: string) {
    const product = await this.prisma.db.products.findUnique({ where: { id: productId }, select: { id: true, visibility: true, show_on_menu: true } });
    if (!product) throw new NotFoundException('Product not found');
    if (product.visibility !== 'VISIBLE' || !product.show_on_menu) throw new NotFoundException('Product is unavailable for purchase');
    const variant = await this.prisma.db.product_variants.findUnique({ where: { id: variantId }, select: { id: true, product_id: true } });
    if (!variant) throw new NotFoundException('Product variant not found');
    if (variant.product_id !== productId) throw new NotFoundException('Product variant does not belong to the specified product');
  }

  private async ensureCart(client: Pick<PrismaService['db'], 'carts'>, userId: string) {
    return client.carts.upsert({ where: { user_id: userId }, create: { user_id: userId }, update: {}, select: { id: true } });
  }

  private mapItem(row: any) {
    if (row.type === 'CUSTOM_PLATE') {
      const items = row.custom_plate_items.map((item: any) => ({ product: { id: item.products.id, nameEn: item.products.name_en, nameDe: item.products.name_de, imageUrl: item.products.image_url }, variant: { id: item.product_variants.id, size: item.product_variants.size, price: Number(item.product_variants.price.toString()) } }));
      const total = items.reduce((sum: number, item: any) => sum + item.variant.price, 0);
      return { id: row.id, type: row.type, syrupPreference: row.syrup_preference, items, subtotal: Number(total.toFixed(2)) };
    }
    const price = Number(row.product_variants.price.toString());
    return { id: row.id, type: row.type, product: { id: row.product_variants.products.id, nameEn: row.product_variants.products.name_en, nameDe: row.product_variants.products.name_de, imageUrl: row.product_variants.products.image_url }, variant: { id: row.product_variants.id, size: row.product_variants.size, price }, quantity: row.quantity, syrupPreference: row.syrup_preference, subtotal: Number((price * row.quantity).toFixed(2)) };
  }

  private mapCart(rows: any[]) {
    const items = rows.map((row) => this.mapItem(row));
    return { items, totalItems: items.reduce((total, item) => total + (item.type === 'CUSTOM_PLATE' ? 1 : item.quantity), 0), totalPrice: Number(items.reduce((total, item) => total + item.subtotal, 0).toFixed(2)) };
  }
}
