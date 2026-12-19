import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const categories = await this.prisma.db.categories.findMany({ where: { is_visible: true }, orderBy: { sort_order: 'asc' } });
    return { data: categories.map((c) => this.mapCategory(c)) };
  }

  async findOne(id: string) {
    const category = await this.prisma.db.categories.findFirst({
      where: { id, is_visible: true }, orderBy: { sort_order: 'asc' },
      include: { products: { where: { visibility: 'VISIBLE', show_on_menu: true, product_variants: { some: {} } }, orderBy: { sort_order: 'asc' }, include: { product_variants: { orderBy: { sort_order: 'asc' } } } } },
    });
    if (!category) throw new NotFoundException('Category not found');
    return { ...this.mapCategory(category), products: category.products.map((product) => ({
      id: product.id, nameEn: product.name_en, nameDe: product.name_de, descriptionEn: product.description_en,
      descriptionDe: product.description_de, imageUrl: product.image_url, isVegan: product.is_vegan,
      sortOrder: product.sort_order, variants: product.product_variants.map((v) => ({ id: v.id, size: v.size, price: Number(v.price), sortOrder: v.sort_order })),
    })) };
  }

  async create(input: { nameEn: string; nameDe: string; sortOrder: number }) {
    const category = await this.prisma.db.categories.create({ data: { name_en: input.nameEn, name_de: input.nameDe, sort_order: input.sortOrder } });
    return this.mapCategory(category);
  }

  async update(id: string, input: { nameEn?: string; nameDe?: string; sortOrder?: number; isActive?: boolean }) {
    await this.ensureExists(id);
    const category = await this.prisma.db.categories.update({ where: { id }, data: {
      ...(input.nameEn !== undefined ? { name_en: input.nameEn } : {}), ...(input.nameDe !== undefined ? { name_de: input.nameDe } : {}),
      ...(input.sortOrder !== undefined ? { sort_order: input.sortOrder } : {}), ...(input.isActive !== undefined ? { is_visible: input.isActive } : {}),
    } });
    return this.mapCategory(category);
  }

  async remove(id: string) { await this.ensureExists(id); await this.prisma.db.categories.delete({ where: { id } }); return { message: 'Category deleted' }; }

  private async ensureExists(id: string) { if (!(await this.prisma.db.categories.findUnique({ where: { id }, select: { id: true } }))) throw new NotFoundException('Category not found'); }
  private mapCategory(category: { id: string; name_en: string; name_de: string; sort_order: number; is_visible: boolean }) {
    return { id: category.id, nameEn: category.name_en, nameDe: category.name_de, sortOrder: category.sort_order, isActive: category.is_visible };
  }
}
