import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { StorageService } from '../storage/storage.service';
import type { CreateProductDto } from './dto/create-product.dto';
import type { ProductVariantDto } from './dto/product-variant.dto';
import type { QueryProductsDto } from './dto/query-products.dto';
import type { UpdateProductDto } from './dto/update-product.dto';
import type { UpdateProductVisibilityDto } from './dto/update-product-visibility.dto';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService, private readonly storage: StorageService) { }
  private publicWhere = { visibility: 'VISIBLE' as const, show_on_menu: true, product_variants: { some: {} } };

  async list(query: QueryProductsDto, admin: boolean) {
    const where = { ...(admin ? {} : this.publicWhere), ...(query.categoryId ? { category_id: query.categoryId } : {}), ...(query.isVegan !== undefined ? { is_vegan: query.isVegan } : {}), ...(query.search ? { OR: [{ name_en: { contains: query.search, mode: 'insensitive' as const } }, { name_de: { contains: query.search, mode: 'insensitive' as const } }] } : {}) };
    const direction = query.sortBy === 'price_desc' ? 'desc' as const : 'asc' as const;
    const orderBy: Prisma.productsOrderByWithRelationInput[] = query.sortBy === 'name_asc' ? [{ name_en: 'asc' }, { id: 'asc' }]
      : query.sortBy === 'name_desc' ? [{ name_en: 'desc' as const }, { id: 'asc' as const }]
        : query.sortBy === 'newest' ? [{ created_at: 'desc' as const }, { id: 'asc' as const }]
          : [{ sort_order: 'asc' as const }, { id: 'asc' as const }];
    const priceIds = query.sortBy === 'price_asc' || query.sortBy === 'price_desc' ? await this.prisma.db.$queryRaw<{ id: string }[]>(Prisma.sql`
      SELECT p.id FROM public.products p
      LEFT JOIN LATERAL (SELECT MIN(v.price) AS min_price FROM public.product_variants v WHERE v.product_id = p.id) price ON TRUE
      WHERE (${admin} OR (p.visibility::text = 'VISIBLE' AND p.show_on_menu = TRUE AND EXISTS (SELECT 1 FROM public.product_variants v WHERE v.product_id = p.id)))
        AND (${query.categoryId ?? null}::uuid IS NULL OR p.category_id = ${query.categoryId ?? null}::uuid)
        AND (${query.isVegan ?? null}::boolean IS NULL OR p.is_vegan = ${query.isVegan ?? null}::boolean)
        AND (${query.search ?? null}::text IS NULL OR p.name_en ILIKE '%' || ${query.search ?? null}::text || '%' OR p.name_de ILIKE '%' || ${query.search ?? null}::text || '%')
      ORDER BY price.min_price ${Prisma.raw(direction.toUpperCase())} NULLS LAST, p.id ASC
      LIMIT ${query.limit} OFFSET ${(query.page - 1) * query.limit}
    `) : undefined;
    const pageWhere = priceIds ? { ...where, id: { in: priceIds.map((p) => p.id) } } : where;
    const [rows, total] = await Promise.all([
      this.prisma.db.products.findMany({ where: pageWhere, ...(priceIds ? {} : { skip: (query.page - 1) * query.limit, take: query.limit }), orderBy, include: { categories: true, product_variants: { orderBy: { sort_order: 'asc' }, select: { id: true, size: true, price: true, sort_order: true } } } }),
      this.prisma.db.products.count({ where }),
    ]);
    const ordered = priceIds ? [...rows].sort((a, b) => priceIds.findIndex((x) => x.id === a.id) - priceIds.findIndex((x) => x.id === b.id)) : rows;
    return { data: ordered.map((p) => this.mapProduct(p, admin)), meta: { total, page: query.page, limit: query.limit, totalPages: Math.ceil(total / query.limit) } };
  }

  async featured() {
    const rows = await this.prisma.db.products.findMany({ where: { ...this.publicWhere, show_on_home: true }, orderBy: [{ sort_order: 'asc' }, { id: 'asc' }], include: { categories: true, product_variants: { orderBy: { sort_order: 'asc' }, select: { id: true, size: true, price: true, sort_order: true } } } });
    return { data: rows.map((p) => this.mapProduct(p, false)) };
  }

  async findOne(id: string, admin: boolean) {
    const row = await this.prisma.db.products.findFirst({ where: { id, ...(admin ? {} : this.publicWhere) }, include: { categories: true, product_variants: { orderBy: { sort_order: 'asc' }, select: { id: true, size: true, price: true, sort_order: true } } } });
    if (!row) throw new NotFoundException('Product not found');
    return this.mapProduct(row, admin);
  }


  async create(
    input: CreateProductDto,
    image?: Express.Multer.File,
  ) {
    this.assertUniqueSizes(input.variants);

    if (
      input.categoryId &&
      !(await this.prisma.db.categories.findUnique({
        where: { id: input.categoryId },
        select: { id: true },
      }))
    ) {
      throw new BadRequestException('Category not found');
    }

    // Upload image if provided.
    const uploaded = image
      ? await this.storage.uploadProductImage(image)
      : null;

    const row = await this.prisma.db.products.create({
        data: {
          name_en: input.nameEn,
          name_de: input.nameDe,
          description_en: input.descriptionEn,
          description_de: input.descriptionDe,

          category_id: input.categoryId ?? null,
          image_url: uploaded?.publicUrl ?? null,

          is_vegan: input.isVegan ?? false,
          show_on_home: input.showOnHome ?? false,
          show_on_menu: input.showOnMenu ?? true,
          visibility: input.visibility ?? 'VISIBLE',
          sort_order: input.sortOrder ?? 0,

          product_variants: {
            create: input.variants.map((v, i) => ({
              size: v.size.trim(),
              price: v.price,
              sort_order: i,
            })),
          },
        },
        include: {
          categories: true,
          product_variants: {
            orderBy: { sort_order: 'asc' },
          },
        },
      }).catch(async (error: unknown) => {
        // Remove uploaded image if database creation fails.
        if (uploaded) await this.storage.removeProductImage(uploaded.publicUrl);
        throw error;
      });

    return this.mapProduct(row, true);
  }


  async update(
    id: string,
    input: UpdateProductDto,
    image?: Express.Multer.File,
  ) {
    const current = await this.prisma.db.products.findUnique({ where: { id }, include: { product_variants: true } });
    if (!current) throw new NotFoundException('Product not found');
    if (input.categoryId && !(await this.prisma.db.categories.findUnique({ where: { id: input.categoryId }, select: { id: true } }))) throw new BadRequestException('Category not found');
    if (input.variants !== undefined) {
      if (!input.variants.length) throw new BadRequestException('At least one variant is required');
      this.assertUniqueSizes(input.variants);
    }
    const uploaded = image ? await this.storage.uploadProductImage(image) : null;
    const updated = await this.prisma.db.$transaction(async (tx) => {
        if (input.variants !== undefined) await this.replaceVariants(tx, id, current.product_variants, input.variants);
        await tx.products.update({
          where: { id }, data: {
            ...(input.nameEn !== undefined ? { name_en: input.nameEn } : {}), ...(input.nameDe !== undefined ? { name_de: input.nameDe } : {}),
            ...(input.descriptionEn !== undefined ? { description_en: input.descriptionEn } : {}), ...(input.descriptionDe !== undefined ? { description_de: input.descriptionDe } : {}),
            ...(input.categoryId !== undefined ? { category_id: input.categoryId } : {}), ...(input.isVegan !== undefined ? { is_vegan: input.isVegan } : {}),
            ...(uploaded ? { image_url: uploaded.publicUrl } : {}), ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
            ...(input.showOnHome !== undefined ? { show_on_home: input.showOnHome } : {}), ...(input.showOnMenu !== undefined ? { show_on_menu: input.showOnMenu } : {}),
            ...(input.sortOrder !== undefined ? { sort_order: input.sortOrder } : {}),
          }
        });
        return tx.products.findUniqueOrThrow({ where: { id }, include: { categories: true, product_variants: { orderBy: { sort_order: 'asc' } } } });
      }).catch(async (error: unknown) => {
        if (uploaded) await this.storage.removeProductImage(uploaded.publicUrl);
        throw error;
      });
    if (uploaded && current.image_url) await this.storage.removeProductImage(current.image_url);
    return this.mapProduct(updated, true);
  }

  async updateVisibility(id: string, input: UpdateProductVisibilityDto) {
    if (input.visibility === undefined && input.showOnHome === undefined && input.showOnMenu === undefined) throw new BadRequestException('At least one visibility setting must be provided');
    if (!(await this.prisma.db.products.findUnique({ where: { id }, select: { id: true } }))) throw new NotFoundException('Product not found');
    const row = await this.prisma.db.products.update({ where: { id }, data: { ...(input.visibility !== undefined ? { visibility: input.visibility } : {}), ...(input.showOnHome !== undefined ? { show_on_home: input.showOnHome } : {}), ...(input.showOnMenu !== undefined ? { show_on_menu: input.showOnMenu } : {}) } });
    return { id: row.id, visibility: row.visibility, showOnHome: row.show_on_home, showOnMenu: row.show_on_menu };
  }

  async remove(id: string) {
    const row = await this.prisma.db.products.findUnique({ where: { id }, include: { product_variants: { select: { id: true, _count: { select: { order_items: true } } } }, _count: { select: { order_items: true } } } });
    if (!row) throw new NotFoundException('Product not found');
    const imageUrl = row.image_url;
    if (row._count.order_items > 0 || row.product_variants.some((variant) => variant._count.order_items > 0)) {
      await this.prisma.db.products.update({ where: { id }, data: { visibility: 'HIDDEN', show_on_home: false, show_on_menu: false, image_url: null } });
      await this.storage.removeProductImage(imageUrl);
      return { message: 'Product archived to preserve order history' };
    }
    await this.prisma.db.$transaction(async (tx) => {
      const variantIds = row.product_variants.map((v) => v.id);
      await tx.cart_items.deleteMany({ where: { product_variant_id: { in: variantIds } } });
      await tx.products.delete({ where: { id } });
    });
    await this.storage.removeProductImage(imageUrl);
    return { message: 'Product deleted' };
  }

  private async replaceVariants(tx: Prisma.TransactionClient, productId: string, existing: { id: string; size: string }[], variants: ProductVariantDto[]) {
    const ids = new Set(variants.flatMap((v) => v.id ? [v.id] : []));
    if ([...ids].some((id) => !existing.some((v) => v.id === id))) throw new BadRequestException('Variant ID does not belong to this product');
    const matched = variants.map((v) => ({ input: v, row: v.id ? existing.find((e) => e.id === v.id) : existing.find((e) => e.size === v.size) })).filter((x): x is { input: ProductVariantDto; row: { id: string; size: string } } => Boolean(x.row));
    const retained = new Set(matched.map((x) => x.row.id));
    const removed = existing.filter((v) => !retained.has(v.id));
    const removedIds = removed.map((v) => v.id);
    if (removedIds.length) {
      await tx.cart_items.deleteMany({ where: { product_variant_id: { in: removedIds } } });
      await tx.product_variants.deleteMany({ where: { id: { in: removedIds } } });
    }
    // Vacate size constraints before applying a complete replacement (including swaps).
    for (const [index, item] of matched.entries()) await tx.product_variants.update({ where: { id: item.row.id }, data: { size: `__updating_${productId}_${index}` } });
    for (let i = 0; i < variants.length; i++) {
      const variant = variants[i];
      const match = matched.find((x) => x.input === variant);
      if (match) await tx.product_variants.update({ where: { id: match.row.id }, data: { size: variant.size.trim(), price: variant.price, sort_order: i } });
      else await tx.product_variants.create({ data: { product_id: productId, size: variant.size.trim(), price: variant.price, sort_order: i } });
    }
  }

  private assertUniqueSizes(variants: ProductVariantDto[]) {
    const sizes = variants.map((v) => v.size.trim().toLocaleLowerCase());
    if (sizes.some((size) => !size) || new Set(sizes).size !== sizes.length) throw new BadRequestException('Variant sizes must be non-empty and unique');
  }

  private mapProduct(p: { id: string; name_en: string; name_de: string; description_en: string | null; description_de: string | null; category_id: string | null; image_url: string | null; is_vegan: boolean; visibility: string; show_on_home: boolean; show_on_menu: boolean; sort_order: number; categories: { id: string; name_en: string; name_de: string } | null; product_variants: { id: string; size: string; price: { toString(): string }; sort_order: number }[] }, admin: boolean) {
    return { id: p.id, nameEn: p.name_en, nameDe: p.name_de, descriptionEn: p.description_en, descriptionDe: p.description_de, categoryId: p.category_id, category: p.categories ? { id: p.categories.id, nameEn: p.categories.name_en, nameDe: p.categories.name_de } : null, imageUrl: p.image_url, isVegan: p.is_vegan, ...(admin ? { visibility: p.visibility, showOnHome: p.show_on_home, showOnMenu: p.show_on_menu } : {}), sortOrder: p.sort_order, variants: p.product_variants.map((v) => ({ id: v.id, size: v.size, price: Number(v.price.toString()), sortOrder: v.sort_order })) };
  }
}
