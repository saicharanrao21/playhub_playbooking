import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SAFE_USER_SELECT } from '../common/constants/safe-selects';
import { CreateReviewDto, ModerateReviewDto } from './dto/review.dto';

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async listVenueReviews(venueId: string, skip = 0, take = 20) {
    const [items, total, agg] = await Promise.all([
      this.prisma.review.findMany({
        where: { venueId, status: 'PUBLISHED' },
        include: {
          user: { select: { id: true, fullName: true, avatarUrl: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.review.count({ where: { venueId, status: 'PUBLISHED' } }),
      this.prisma.review.aggregate({
        where: { venueId, status: 'PUBLISHED' },
        _avg: { rating: true },
        _count: { rating: true },
      }),
    ]);

    return {
      items,
      total,
      averageRating: Number((agg._avg.rating || 0).toFixed(2)),
      reviewCount: agg._count.rating || 0,
    };
  }

  async upsertVenueReview(venueId: string, userId: string, dto: CreateReviewDto) {
    const venue = await this.prisma.venue.findUnique({ where: { id: venueId } });
    if (!venue) throw new NotFoundException('Venue not found');

    if (dto.bookingId) {
      const booking = await this.prisma.booking.findFirst({
        where: { id: dto.bookingId, userId, facility: { venueId } },
      });
      if (!booking) {
        throw new BadRequestException('Booking does not match this user or venue');
      }
    }

    const review = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.review.upsert({
        where: { userId_venueId: { userId, venueId } },
        update: {
          rating: dto.rating,
          comment: dto.comment?.trim() || null,
          bookingId: dto.bookingId || null,
          status: 'PUBLISHED',
        },
        create: {
          venueId,
          userId,
          rating: dto.rating,
          comment: dto.comment?.trim() || null,
          bookingId: dto.bookingId || null,
          status: 'PUBLISHED',
        },
        include: {
          user: { select: { id: true, fullName: true, avatarUrl: true } },
        },
      });

      await this._recomputeVenueStats(venueId, tx);
      return saved;
    });

    return review;
  }

  async listAdminReviews(status?: string, skip = 0, take = 25) {
    const where = status ? { status } : {};
    const [items, total] = await Promise.all([
      this.prisma.review.findMany({
        where,
        include: {
          user: { select: SAFE_USER_SELECT },
          venue: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.review.count({ where }),
    ]);
    return { items, total };
  }

  async moderateReview(reviewId: string, dto: ModerateReviewDto) {
    const existing = await this.prisma.review.findUnique({ where: { id: reviewId } });
    if (!existing) throw new NotFoundException('Review not found');

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.review.update({
        where: { id: reviewId },
        data: {
          status: dto.status,
          moderationNotes: dto.moderationNotes?.trim() || null,
        },
        include: {
          user: { select: SAFE_USER_SELECT },
          venue: { select: { id: true, name: true } },
        },
      });

      await this._recomputeVenueStats(existing.venueId, tx);
      return updated;
    });
  }

  private async _recomputeVenueStats(venueId: string, tx: any) {
    const stats = await tx.review.aggregate({
      where: { venueId, status: 'PUBLISHED' },
      _avg: { rating: true },
      _count: { rating: true },
    });

    await tx.venue.update({
      where: { id: venueId },
      data: {
        averageRating: Number((stats._avg.rating || 0).toFixed(2)),
        reviewCount: stats._count.rating || 0,
      },
    });
  }
}
