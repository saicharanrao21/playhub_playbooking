import { Controller, Get, Post, Patch, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { ReviewsService } from './reviews.service';
import { CreateReviewDto, ModerateReviewDto } from './dto/review.dto';
import { Public } from '../common/decorators/public.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PlatformAdminGuard } from '../common/guards/platform-admin.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { UserIdentity } from '../common/interfaces/user-identity.interface';
import { PaginationDto } from '../common/dto/pagination.dto';
import { StatusStringPaginationDto } from '../common/dto/paginated-filter.dto';

@ApiTags('reviews')
@Controller()
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Public()
  @Get('venues/:venueId/reviews')
  @ApiOperation({ summary: 'List published reviews and aggregate rating for a venue' })
  listVenueReviews(
    @Param('venueId') venueId: string,
    @Query() pagination: PaginationDto,
  ) {
    return this.reviewsService.listVenueReviews(venueId, pagination.skip, pagination.limit);
  }

  @Post('venues/:venueId/reviews')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create or update authenticated customer review for a venue' })
  upsertReview(
    @Param('venueId') venueId: string,
    @CurrentUser() user: UserIdentity,
    @Body() dto: CreateReviewDto,
  ) {
    return this.reviewsService.upsertVenueReview(venueId, user.userId, dto);
  }

  @Get('admin/reviews')
  @UseGuards(JwtAuthGuard, PlatformAdminGuard)
  @ApiBearerAuth()
  @ApiQuery({ name: 'status', required: false })
  @ApiOperation({ summary: 'List all customer reviews for moderation' })
  listAdminReviews(@Query() query: StatusStringPaginationDto) {
    return this.reviewsService.listAdminReviews(query.status, query.skip, query.limit);
  }

  @Patch('admin/reviews/:id/moderate')
  @UseGuards(JwtAuthGuard, PlatformAdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Publish, flag, or hide a review and recalculate venue average rating' })
  moderateReview(@Param('id') id: string, @Body() dto: ModerateReviewDto) {
    return this.reviewsService.moderateReview(id, dto);
  }
}
