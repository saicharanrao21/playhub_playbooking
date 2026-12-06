import { Injectable, NotFoundException, BadRequestException, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BookingsService } from '../bookings/bookings.service';
import { AvailabilityService } from '../availability/availability.service';
import { PaymentsService } from '../payments/payments.service';
import { CouponsService } from '../promotions/coupons.service';
import { LoyaltyService } from '../loyalty/loyalty.service';
import { WalletService } from '../wallet/wallet.service';
import { FinanceService } from '../finance/finance.service';
import {
  BookingStatus,
  FacilityStatus,
  PaymentProvider,
  PaymentStatus,
  VenueStatus,
} from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import {
  CustomerCreateBookingDto,
  CustomerCreatePaymentOrderDto,
  CustomerVerifyPaymentDto,
} from './dto/customer-booking.dto';
import { RescheduleBookingDto } from '../bookings/dto/reschedule-booking.dto';
import * as crypto from 'crypto';

@Injectable()
export class CustomerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bookingsService: BookingsService,
    private readonly availabilityService: AvailabilityService,
    private readonly paymentsService: PaymentsService,
    private readonly couponsService: CouponsService,
    private readonly loyaltyService: LoyaltyService,
    private readonly walletService: WalletService,
    @Optional() private readonly financeService?: FinanceService,
  ) {}

  async getPublicVenueDetails(venueId: string) {
    const venue = await this.prisma.venue.findFirst({
      where: { id: venueId, status: VenueStatus.ACTIVE },
      include: {
        cityRel: true,
        business: { select: { id: true, displayName: true, legalName: true, organizationId: true } },
        operatingHours: { orderBy: { dayOfWeek: 'asc' } },
        facilities: {
          where: { status: FacilityStatus.ACTIVE },
          include: {
            pricingRules: true,
            category: true,
            activity: true,
          },
        },
        reviews: {
          where: { status: 'PUBLISHED' },
          include: { user: { select: { id: true, fullName: true, avatarUrl: true } } },
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    });

    if (!venue) {
      throw new NotFoundException('Venue not found or inactive');
    }

    return venue;
  }

  async getVenueAvailability(venueId: string, date: string, facilityId?: string, duration?: number) {
    const venue = await this.prisma.venue.findFirst({
      where: { id: venueId, status: VenueStatus.ACTIVE },
      include: {
        business: { select: { organizationId: true } },
        facilities: {
          where: { status: FacilityStatus.ACTIVE },
          include: { category: true, activity: true },
        },
      },
    });

    if (!venue) {
      throw new NotFoundException('Venue not found');
    }

    const organizationId = venue.business.organizationId;
    const targetFacilities = facilityId
      ? venue.facilities.filter((f) => f.id === facilityId)
      : venue.facilities;

    if (facilityId && targetFacilities.length === 0) {
      throw new NotFoundException('Facility not found in this venue');
    }

    const facilitySlots = await Promise.all(
      targetFacilities.map(async (f) => {
        const result = await this.availabilityService.getAvailability(
          organizationId,
          f.id,
          date,
          duration,
        );
        return {
          facilityId: f.id,
          facilityName: f.name,
          sportType: f.activity?.name || f.category?.name || 'Sports',
          defaultSlotDuration: f.defaultSlotDuration,
          ...result,
        };
      }),
    );

    return {
      venueId: venue.id,
      venueName: venue.name,
      organizationId,
      date,
      timezone: venue.timezone,
      facilities: facilitySlots,
    };
  }

  async getFacilityAvailability(facilityId: string, date: string, duration?: number) {
    const facility = await this.prisma.facility.findFirst({
      where: { id: facilityId, status: FacilityStatus.ACTIVE },
      include: {
        venue: { include: { business: { select: { organizationId: true } } } },
      },
    });

    if (!facility) {
      throw new NotFoundException('Facility not found');
    }

    return this.availabilityService.getAvailability(
      facility.venue.business.organizationId,
      facilityId,
      date,
      duration,
    );
  }

  async createCustomerBooking(
    userId: string,
    dto: CustomerCreateBookingDto,
    headerIdempotencyKey?: string,
  ) {
    const facility = await this.prisma.facility.findFirst({
      where: {
        id: dto.facilityId,
        status: FacilityStatus.ACTIVE,
        venue: { status: VenueStatus.ACTIVE },
      },
      include: {
        venue: { include: { business: { select: { organizationId: true } } } },
      },
    });

    if (!facility) {
      throw new NotFoundException('Active facility or venue not found');
    }

    const organizationId = facility.venue.business.organizationId;
    const venueId = facility.venueId;
    const idempotencyKey = dto.idempotencyKey || headerIdempotencyKey;

    const booking = await this.bookingsService.create(
      organizationId,
      userId,
      dto.facilityId,
      { startTime: dto.startTime, endTime: dto.endTime },
      idempotencyKey,
    );

    try {
      // Server-side discounts: Coupon + Active Membership + Loyalty + Wallet checkout
      const subtotal = Number(booking.totalPrice || 0);
      let totalDiscount = 0;
      let appliedCoupon: { couponId: string; code: string; discountAmount: number } | null = null;

      if (dto.couponCode && subtotal > 0) {
        const validation = await this.couponsService.validateCoupon(userId, {
          code: dto.couponCode,
          bookingAmount: subtotal,
          organizationId,
          venueId,
          facilityId: dto.facilityId,
        });
        if (validation.isValid) {
          totalDiscount += validation.discountAmount;
          appliedCoupon = {
            couponId: validation.couponId,
            code: validation.code,
            discountAmount: validation.discountAmount,
          };
        }
      }

      // Active membership benefit (e.g. benefits: { discountPercentage: 10 })
      const membership = await this.prisma.customerMembership.findFirst({
        where: {
          userId,
          status: 'ACTIVE',
          expiryDate: { gt: new Date() },
          OR: [{ organizationId: null }, { organizationId }],
        },
        include: { plan: true },
      });

      if (membership?.plan?.benefits && typeof membership.plan.benefits === 'object') {
        const pct = Number((membership.plan.benefits as any).discountPercentage || 0);
        if (pct > 0 && pct <= 50) {
          const memDisc = Math.round(((subtotal - totalDiscount) * pct) / 100);
          totalDiscount += Math.max(0, memDisc);
        }
      }

      let loyaltyPointsUsed = 0;
      if (dto.loyaltyPointsToRedeem && dto.loyaltyPointsToRedeem > 0) {
        const remainingBeforeLoyalty = Math.max(0, subtotal - totalDiscount);
        loyaltyPointsUsed = Math.min(dto.loyaltyPointsToRedeem, Math.floor(remainingBeforeLoyalty));
        if (loyaltyPointsUsed > 0) {
          await this.loyaltyService.redeemPoints(
            userId,
            loyaltyPointsUsed,
            'BOOKING',
            booking.id,
            `redeem_booking_${booking.id}`,
          );
          totalDiscount += loyaltyPointsUsed;
        }
      }

      const finalAmount = Math.max(0, Number((subtotal - totalDiscount).toFixed(2)));
      const updatedBooking = await this.prisma.$transaction(async (tx) => {
        if (appliedCoupon) {
          await this.couponsService.recordRedemption(
            tx,
            appliedCoupon.couponId,
            userId,
            booking.id,
            appliedCoupon.discountAmount,
          );
        }

        return tx.booking.update({
          where: { id: booking.id },
          data: {
            subtotalAmount: new Decimal(subtotal),
            discountAmount: new Decimal(totalDiscount),
            taxAmount: new Decimal(0),
            totalPrice: new Decimal(finalAmount),
            couponCode: appliedCoupon?.code || null,
            loyaltyPointsUsed,
          },
          include: {
            facility: { include: { venue: true } },
          },
        });
      });

      if (finalAmount === 0) {
        return this.prisma.booking.update({
          where: { id: booking.id },
          data: { status: BookingStatus.CONFIRMED },
          include: { facility: { include: { venue: true } } },
        });
      }

      if (dto.useWallet) {
        await this.walletService.debitWallet(
          userId,
          finalAmount,
          booking.id,
          `Booking #${booking.id} at ${facility.venue.name}`,
          `wallet_booking_${booking.id}`,
        );

        const walletPayment = await this.prisma.payment.create({
          data: {
            organizationId,
            bookingId: booking.id,
            amount: new Decimal(finalAmount),
            currency: booking.currency || 'INR',
            status: PaymentStatus.CAPTURED,
            provider: PaymentProvider.WALLET,
            providerOrderId: `wallet_ord_${booking.id}`,
            providerPaymentId: `wallet_pay_${crypto.randomBytes(6).toString('hex')}`,
          },
        });

        const confirmed = await this.prisma.booking.update({
          where: { id: booking.id },
          data: { status: BookingStatus.CONFIRMED },
          include: { facility: { include: { venue: true } }, payments: true },
        });

        if (this.financeService) {
          await this.financeService
            .recordPayment({
              paymentId: walletPayment.id,
              bookingId: booking.id,
              organizationId,
              amount: walletPayment.amount,
              userId,
            })
            .catch(() => null);
        }

        return confirmed;
      }

      return updatedBooking;
    } catch (err) {
      // Roll back unpaid pending reservation cleanly so failed coupon/wallet checks never lock court slots
      await this.prisma.booking
        .update({
          where: { id: booking.id },
          data: { status: BookingStatus.CANCELLED },
        })
        .catch(() => null);
      throw err;
    }
  }

  async listCustomerBookings(userId: string, skip = 0, take = 20, status?: BookingStatus) {
    const where: any = { userId };
    if (status) where.status = status;

    const [items, total] = await Promise.all([
      this.prisma.booking.findMany({
        where,
        include: {
          facility: {
            include: {
              venue: { include: { cityRel: true } },
              category: true,
            },
          },
          payments: true,
          checkIn: true,
        },
        orderBy: { startTime: 'desc' },
        skip,
        take,
      }),
      this.prisma.booking.count({ where }),
    ]);

    return { items, total };
  }

  async getCustomerBooking(userId: string, bookingId: string) {
    const booking = await this.prisma.booking.findFirst({
      where: { id: bookingId, userId },
      include: {
        facility: {
          include: {
            venue: { include: { cityRel: true, operatingHours: true } },
            category: true,
          },
        },
        payments: true,
        checkIn: true,
        disputes: true,
      },
    });
    if (!booking) throw new NotFoundException('Booking not found');
    return booking;
  }

  async cancelCustomerBooking(userId: string, bookingId: string, reason?: string) {
    const booking = await this.prisma.booking.findFirst({ where: { id: bookingId, userId } });
    if (!booking) throw new NotFoundException('Booking not found');
    return this.bookingsService.cancel(booking.organizationId, bookingId, reason, userId);
  }

  async rescheduleCustomerBooking(userId: string, bookingId: string, dto: RescheduleBookingDto) {
    const booking = await this.prisma.booking.findFirst({ where: { id: bookingId, userId } });
    if (!booking) throw new NotFoundException('Booking not found');
    return this.bookingsService.reschedule(booking.organizationId, bookingId, dto, userId);
  }

  async getCustomerQrPass(userId: string, bookingId: string) {
    const booking = await this.prisma.booking.findFirst({ where: { id: bookingId, userId } });
    if (!booking) throw new NotFoundException('Booking not found');
    return this.bookingsService.getQrPass(booking.organizationId, bookingId, userId);
  }

  async createCustomerPaymentOrder(
    userId: string,
    dto: CustomerCreatePaymentOrderDto,
    idempotencyKey?: string,
  ) {
    const booking = await this.prisma.booking.findFirst({ where: { id: dto.bookingId, userId } });
    if (!booking) throw new NotFoundException('Booking not found for current customer');

    return this.paymentsService.createOrder(
      booking.organizationId,
      userId,
      { bookingId: dto.bookingId, provider: dto.provider },
      idempotencyKey,
      dto.provider,
    );
  }

  async verifyCustomerPayment(userId: string, dto: CustomerVerifyPaymentDto) {
    const payment = await this.prisma.payment.findUnique({
      where: { providerOrderId: dto.providerOrderId },
      include: { booking: true },
    });
    if (!payment || payment.booking.userId !== userId) {
      throw new NotFoundException('Payment order not found');
    }

    return this.paymentsService.verifyPayment(payment.organizationId, userId, {
      providerOrderId: dto.providerOrderId,
      providerPaymentId: dto.providerPaymentId,
      signature: dto.providerSignature || dto.signature || '',
    });
  }

  async listCustomerPayments(userId: string, skip = 0, take = 20) {
    const [items, total] = await Promise.all([
      this.prisma.payment.findMany({
        where: { booking: { userId } },
        include: {
          booking: {
            include: {
              facility: { include: { venue: { select: { id: true, name: true } } } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.payment.count({ where: { booking: { userId } } }),
    ]);

    return { items, total };
  }

  async listCustomerNotifications(userId: string, skip = 0, take = 30) {
    const [items, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.notification.count({ where: { userId } }),
      this.prisma.notification.count({ where: { userId, isRead: false } }),
    ]);
    return { items, total, unreadCount };
  }

  async markNotificationRead(userId: string, id: string) {
    const notif = await this.prisma.notification.findFirst({ where: { id, userId } });
    if (!notif) throw new NotFoundException('Notification not found');
    return this.prisma.notification.update({
      where: { id },
      data: { isRead: true, readAt: new Date() },
    });
  }

  async markAllNotificationsRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
  }

  async listAvailableCoupons(organizationId?: string) {
    const now = new Date();
    return this.prisma.coupon.findMany({
      where: {
        isActive: true,
        validFrom: { lte: now },
        validTo: { gte: now },
        ...(organizationId
          ? { OR: [{ organizationId: null }, { organizationId }] }
          : {}),
      },
      orderBy: { discountValue: 'desc' },
      take: 25,
    });
  }
}
