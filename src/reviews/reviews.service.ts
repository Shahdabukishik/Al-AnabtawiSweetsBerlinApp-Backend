import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}
  async create(customerId: string, orderId: string, input: { rating: number; comment?: string | null }) {
    const order = await this.prisma.db.orders.findUnique({ where: { id: orderId }, select: { customer_id: true, order_status: true } });
    if (!order) throw new NotFoundException('Order not found');
    if (order.customer_id !== customerId) throw new ForbiddenException('You can only review your own orders');
    if (order.order_status !== 'COMPLETED') throw new BadRequestException('Only completed orders can be reviewed');
    if (await this.prisma.db.order_reviews.findUnique({ where: { order_id: orderId } })) throw new BadRequestException('This order has already been reviewed');
    try { return await this.prisma.db.order_reviews.create({ data: { order_id: orderId, customer_id: customerId, rating: input.rating, comment: input.comment ?? null } }); }
    catch (error) { if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') throw new BadRequestException('This order has already been reviewed'); throw error; }
  }
  async get(id: string) { const row = await this.prisma.db.order_reviews.findUnique({ where: { id }, include: { users: { select: { id: true, full_name: true } } } }); if (!row) throw new NotFoundException('Review not found'); return row; }
  async list(page: number, limit: number) { const [data, total] = await Promise.all([this.prisma.db.order_reviews.findMany({ skip: (page - 1) * limit, take: limit, orderBy: { created_at: 'desc' }, include: { users: { select: { id: true, full_name: true } } } }), this.prisma.db.order_reviews.count()]); return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } }; }
  async update(userId: string, id: string, input: { rating?: number; comment?: string | null }) { const row = await this.prisma.db.order_reviews.findUnique({ where: { id } }); if (!row) throw new NotFoundException('Review not found'); if (row.customer_id !== userId) throw new ForbiddenException('You can only edit your own review'); if (input.rating === undefined && input.comment === undefined) throw new BadRequestException('At least one review field must be provided'); return this.prisma.db.order_reviews.update({ where: { id }, data: { ...(input.rating !== undefined ? { rating: input.rating } : {}), ...(input.comment !== undefined ? { comment: input.comment } : {}) } }); }
  async remove(userId: string, id: string, identity: { role?: string }) { const row = await this.prisma.db.order_reviews.findUnique({ where: { id } }); if (!row) throw new NotFoundException('Review not found'); if (row.customer_id !== userId && identity.role !== 'ADMIN') throw new ForbiddenException('You can only delete your own review'); await this.prisma.db.order_reviews.delete({ where: { id } }); return { message: 'Review deleted' }; }
  async stats() { const [aggregate, groups] = await Promise.all([this.prisma.db.order_reviews.aggregate({ _avg: { rating: true }, _count: { _all: true } }), this.prisma.db.order_reviews.groupBy({ by: ['rating'], _count: { _all: true } })]); const ratingDistribution: Record<string, number> = { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 }; for (const group of groups) ratingDistribution[String(group.rating)] = group._count._all; return { averageRating: aggregate._avg.rating ?? 0, totalReviews: aggregate._count._all, ratingDistribution }; }
}
