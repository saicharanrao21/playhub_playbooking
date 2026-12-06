import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CustomerService } from './customer.service';
import {
  CustomerCreateBookingDto,
  CustomerCreatePaymentOrderDto,
  CustomerVerifyPaymentDto,
} from './dto/customer-booking.dto';
import { RescheduleBookingDto } from '../bookings/dto/reschedule-booking.dto';
import { CancelBookingDto } from '../bookings/dto/cancel-booking.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { UserIdentity } from '../common/interfaces/user-identity.interface';
import { PaginationDto } from '../common/dto/pagination.dto';
import { CustomerBookingsQueryDto } from '../common/dto/paginated-filter.dto';
import { BookingStatus } from '@prisma/client';

@ApiTags('customer')
@Controller()
export class CustomerController {
  constructor(private readonly customerService: CustomerService) {}

  @Public()
  @Get('venues/:id')
  @ApiOperation({ summary: 'Public: Get full venue details, courts, pricing and reviews' })
  getVenueDetails(@Param('id') id: string) {
    return this.customerService.getPublicVenueDetails(id);
  }

  @Public()
  @Get('venues/:id/availability')
  @ApiOperation({ summary: 'Public: Get available booking slots across a venue' })
  @ApiQuery({ name: 'date', required: true })
  @ApiQuery({ name: 'facilityId', required: false })
  @ApiQuery({ name: 'duration', required: false })
  getVenueAvailability(
    @Param('id') venueId: string,
    @Query('date') date: string,
    @Query('facilityId') facilityId?: string,
    @Query('duration') duration?: number,
  ) {
    const targetDate = date || new Date().toISOString().slice(0, 10);
    return this.customerService.getVenueAvailability(
      venueId,
      targetDate,
      facilityId,
      duration ? Number(duration) : undefined,
    );
  }

  @Public()
  @Get('facilities/:facilityId/availability')
  @ApiOperation({ summary: 'Public: Get available booking slots for a specific court/facility' })
  @ApiQuery({ name: 'date', required: true })
  @ApiQuery({ name: 'duration', required: false })
  getFacilityAvailability(
    @Param('facilityId') facilityId: string,
    @Query('date') date: string,
    @Query('duration') duration?: number,
  ) {
    const targetDate = date || new Date().toISOString().slice(0, 10);
    return this.customerService.getFacilityAvailability(
      facilityId,
      targetDate,
      duration ? Number(duration) : undefined,
    );
  }

  @Public()
  @Get('coupons/available')
  @ApiOperation({ summary: 'List active promotional coupons applicable to customer bookings' })
  getAvailableCoupons(@Query('organizationId') organizationId?: string) {
    return this.customerService.listAvailableCoupons(organizationId);
  }

  @Post('bookings')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Customer: Create booking with server-validated discounts & optional wallet payment' })
  createBooking(
    @CurrentUser() user: UserIdentity,
    @Body() dto: CustomerCreateBookingDto,
    @Req() req: any,
  ) {
    return this.customerService.createCustomerBooking(
      user.userId,
      dto,
      req.headers['x-idempotency-key'],
    );
  }

  @Get('bookings/me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Customer: List own bookings' })
  @ApiQuery({ name: 'status', enum: BookingStatus, required: false })
  listMyBookings(
    @CurrentUser() user: UserIdentity,
    @Query() query: CustomerBookingsQueryDto,
  ) {
    return this.customerService.listCustomerBookings(
      user.userId,
      query.skip,
      query.limit,
      query.status,
    );
  }

  @Get('bookings/:id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Customer: Get specific booking detail' })
  getMyBooking(@CurrentUser() user: UserIdentity, @Param('id') id: string) {
    return this.customerService.getCustomerBooking(user.userId, id);
  }

  @Patch('bookings/:id/cancel')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Customer: Cancel own booking' })
  cancelMyBooking(
    @CurrentUser() user: UserIdentity,
    @Param('id') id: string,
    @Body() dto: CancelBookingDto,
  ) {
    return this.customerService.cancelCustomerBooking(user.userId, id, dto.reason);
  }

  @Patch('bookings/:id/reschedule')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Customer: Reschedule own booking' })
  rescheduleMyBooking(
    @CurrentUser() user: UserIdentity,
    @Param('id') id: string,
    @Body() dto: RescheduleBookingDto,
  ) {
    return this.customerService.rescheduleCustomerBooking(user.userId, id, dto);
  }

  @Get('bookings/:id/qr-pass')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Customer: Retrieve signed QR check-in pass' })
  getMyQrPass(@CurrentUser() user: UserIdentity, @Param('id') id: string) {
    return this.customerService.getCustomerQrPass(user.userId, id);
  }

  @Post('payments/order')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Customer: Create payment gateway order for a booking' })
  createPaymentOrder(
    @CurrentUser() user: UserIdentity,
    @Body() dto: CustomerCreatePaymentOrderDto,
    @Req() req: any,
  ) {
    return this.customerService.createCustomerPaymentOrder(
      user.userId,
      dto,
      req.headers['x-idempotency-key'],
    );
  }

  @Post('payments/verify')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Customer: Verify completed payment gateway checkout' })
  verifyPayment(
    @CurrentUser() user: UserIdentity,
    @Body() dto: CustomerVerifyPaymentDto,
  ) {
    return this.customerService.verifyCustomerPayment(user.userId, dto);
  }

  @Get('payments/me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Customer: List payment transactions & receipts' })
  listMyPayments(@CurrentUser() user: UserIdentity, @Query() pagination: PaginationDto) {
    return this.customerService.listCustomerPayments(
      user.userId,
      pagination.skip,
      pagination.limit,
    );
  }

  @Get('notifications/me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Customer: Fetch cross-organization notifications' })
  listMyNotifications(@CurrentUser() user: UserIdentity, @Query() pagination: PaginationDto) {
    return this.customerService.listCustomerNotifications(
      user.userId,
      pagination.skip,
      pagination.limit,
    );
  }

  @Patch('notifications/me/read-all')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Customer: Mark all notifications as read' })
  markAllNotificationsRead(@CurrentUser() user: UserIdentity) {
    return this.customerService.markAllNotificationsRead(user.userId);
  }

  @Patch('notifications/me/:id/read')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Customer: Mark notification as read' })
  markNotificationRead(@CurrentUser() user: UserIdentity, @Param('id') id: string) {
    return this.customerService.markNotificationRead(user.userId, id);
  }
}
