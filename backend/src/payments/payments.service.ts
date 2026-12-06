import { Injectable, NotFoundException, ForbiddenException, ConflictException, BadRequestException, Logger, Inject } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { IPaymentProvider, PAYMENT_PROVIDER } from './interfaces/payment-provider.interface';
import { PaymentProviderFactory } from './providers/payment-provider.factory';
import { CreatePaymentOrderDto } from './dto/create-payment-order.dto';
import { VerifyPaymentDto } from './dto/verify-payment.dto';
import { PaymentStatus, BookingStatus, PaymentProvider } from '@prisma/client';
import { Events } from '../common/constants/events';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  private readonly TERMINAL_STATES: PaymentStatus[] = [
    PaymentStatus.CAPTURED,
    PaymentStatus.FAILED,
    PaymentStatus.CANCELLED,
    PaymentStatus.REFUNDED,
  ];

  constructor(
    private prisma: PrismaService,
    private providerFactory: PaymentProviderFactory,
    private eventEmitter: EventEmitter2,
    @Inject(PAYMENT_PROVIDER) private defaultProvider: IPaymentProvider,
  ) {}

  /**
   * Validates if a transition from current status to next status is allowed.
   */
  private canTransition(current: PaymentStatus, next: PaymentStatus): boolean {
    if (current === next) return true;
    if (this.TERMINAL_STATES.includes(current) && next !== PaymentStatus.REFUNDED) {
      return false;
    }
    if (current === PaymentStatus.CAPTURED && next === PaymentStatus.REFUNDED) {
      return true;
    }

    const allowed: Record<PaymentStatus, PaymentStatus[]> = {
      [PaymentStatus.INITIATED]: [PaymentStatus.PENDING, PaymentStatus.AUTHORIZED, PaymentStatus.CAPTURED, PaymentStatus.FAILED, PaymentStatus.CANCELLED],
      [PaymentStatus.PENDING]: [PaymentStatus.AUTHORIZED, PaymentStatus.CAPTURED, PaymentStatus.FAILED, PaymentStatus.CANCELLED],
      [PaymentStatus.AUTHORIZED]: [PaymentStatus.CAPTURED, PaymentStatus.FAILED, PaymentStatus.CANCELLED],
      [PaymentStatus.CAPTURED]: [PaymentStatus.REFUNDED],
      [PaymentStatus.FAILED]: [],
      [PaymentStatus.CANCELLED]: [],
      [PaymentStatus.REFUNDED]: [],
    };

    return allowed[current]?.includes(next) || false;
  }

  async createOrder(
    organizationId: string,
    userId: string,
    dto: CreatePaymentOrderDto,
    idempotencyKey?: string,
    requestedProvider: PaymentProvider = PaymentProvider.RAZORPAY
  ) {
    const booking = await this.prisma.booking.findFirst({
      where: { id: dto.bookingId, organizationId },
      include: { payments: true }
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.userId !== userId) {
      throw new ForbiddenException('Not authorized to create payment for this booking');
    }

    if (booking.status === BookingStatus.CANCELLED || booking.status === BookingStatus.COMPLETED) {
      throw new BadRequestException(`Cannot pay for a booking in ${booking.status} status`);
    }

    if (idempotencyKey) {
      const existing = await this.prisma.payment.findUnique({
        where: { idempotencyKey }
      });
      if (existing) {
        if (existing.bookingId !== dto.bookingId || existing.organizationId !== organizationId) {
          throw new ConflictException('Idempotency key mismatch');
        }
        return existing;
      }
    }

    // Integrity check: Reuse existing INITIATED/PENDING payment if it exists for this booking and provider
    const existingActive = booking.payments.find(p =>
        p.provider === requestedProvider &&
        (p.status === PaymentStatus.INITIATED || p.status === PaymentStatus.PENDING)
    );
    if (existingActive) {
        return existingActive;
    }

    const alreadyPaid = booking.payments.find(p =>
      p.status === PaymentStatus.CAPTURED || p.status === PaymentStatus.AUTHORIZED
    );
    if (alreadyPaid) {
      throw new ConflictException('Booking is already paid or authorized');
    }

    if (!booking.totalPrice) {
       throw new BadRequestException('Booking has no price associated');
    }

    const amountInMinorUnits = Math.round(Number(booking.totalPrice) * 100);
    const provider = this.providerFactory.getProvider(requestedProvider);

    const order = await provider.createOrder({
      amount: amountInMinorUnits,
      currency: booking.currency || 'INR',
      receipt: booking.id,
      notes: { organizationId, bookingId: booking.id, userId },
      metadata: { provider: requestedProvider }
    });

    return this.prisma.payment.create({
      data: {
        organizationId,
        bookingId: booking.id,
        amount: booking.totalPrice,
        currency: booking.currency || 'INR',
        status: PaymentStatus.INITIATED,
        provider: requestedProvider,
        providerOrderId: order.id,
        idempotencyKey,
        metadata: order.providerMetadata || {},
      }
    });
  }

  async verifyPayment(organizationId: string, userId: string, dto: VerifyPaymentDto) {
    const payment = await this.prisma.payment.findUnique({
      where: { providerOrderId: dto.providerOrderId },
      include: { booking: true }
    });

    if (!payment || payment.organizationId !== organizationId) {
      this.logger.warn(`Verify failed: Payment record not found for Order ${dto.providerOrderId}`);
      throw new NotFoundException('Payment record not found');
    }

    if (payment.booking.userId !== userId) {
      this.logger.warn(`Verify failed: User ${userId} tried to verify payment owned by ${payment.booking.userId}`);
      throw new ForbiddenException('Not authorized to verify this payment');
    }

    if (payment.status === PaymentStatus.CAPTURED) {
       return { status: 'success', booking: payment.booking };
    }

    if (!this.canTransition(payment.status, PaymentStatus.CAPTURED)) {
      throw new BadRequestException(`Invalid state transition from ${payment.status} to CAPTURED`);
    }

    const provider = this.providerFactory.getProvider(payment.provider);

    let isValid = false;
    const amountInMinorUnits = Math.round(Number(payment.amount) * 100);
    if (provider.verifyCheckout) {
      isValid = await provider.verifyCheckout(dto, amountInMinorUnits);
    } else {
      isValid = provider.verifyWebhookSignature(JSON.stringify(dto), dto.signature);
    }

    if (!isValid) {
      this.logger.error(`Invalid payment verification for Order ${dto.providerOrderId}`);
      throw new BadRequestException('Invalid payment signature or verification failed');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const latestPayment = await tx.payment.findUnique({
        where: { id: payment.id }
      });
      if (latestPayment.status === PaymentStatus.CAPTURED) {
        return { payment: latestPayment, booking: payment.booking, wasAlreadyCaptured: true };
      }

      const updatedPayment = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.CAPTURED,
          providerPaymentId: dto.providerPaymentId,
          providerSignature: dto.signature,
          metadata: {
            ...(payment.metadata as any || {}),
            ...dto.metadata,
          },
        }
      });

      const updatedBooking = await tx.booking.update({
        where: {
          id: payment.bookingId,
          status: { in: [BookingStatus.PENDING] }
        },
        data: {
          status: BookingStatus.CONFIRMED,
        }
      }).catch(() => {
        this.logger.warn(`Authoritative confirmation ignored: Booking ${payment.bookingId} is already ${payment.booking.status}`);
        return null;
      });

      return { payment: updatedPayment, booking: updatedBooking || payment.booking, wasAlreadyCaptured: false, transitionedBooking: !!updatedBooking };
    }, { isolationLevel: 'Serializable' });

    if (!result.wasAlreadyCaptured) {
      this.eventEmitter.emit(Events.PAYMENT_CAPTURED, {
        paymentId: result.payment.id,
        bookingId: result.payment.bookingId,
        organizationId: result.payment.organizationId,
        userId: userId,
        amount: result.payment.amount,
      });

      if (result.transitionedBooking) {
        this.eventEmitter.emit(Events.BOOKING_CONFIRMED, {
          bookingId: result.booking.id,
          organizationId: result.booking.organizationId,
          userId: result.booking.userId,
          facilityName: 'facility',
          startTime: result.booking.startTime,
        });
      }
    }

    return { status: 'success', booking: result.booking };
  }

  async handleWebhook(providerType: string, payload: any, signature: string, rawBody?: string) {
    this.logger.log(`Received webhook for ${providerType}`);

    const pType = providerType.toUpperCase() as PaymentProvider;
    const provider = this.providerFactory.getProvider(pType);

    const bodyToVerify = rawBody || JSON.stringify(payload);
    const isValid = provider.verifyWebhookSignature(bodyToVerify, signature);

    if (!isValid) {
      this.logger.warn(`Invalid webhook signature from ${providerType}`);
      throw new BadRequestException('Invalid webhook signature');
    }

    const providerEventId = payload.id || payload.event_id || `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const eventType = payload.event || payload.type;

    // 1. Webhook Idempotency Check
    const existingEvent = await this.prisma.paymentWebhookEvent.findUnique({
        where: { provider_providerEventId: { provider: pType, providerEventId } }
    });
    if (existingEvent) {
        return { status: 'ignored', reason: 'Duplicate event' };
    }

    const providerOrderId = payload.order_id || payload.data?.object?.id || payload.payload?.payment?.entity?.order_id;
    const providerPaymentId = payload.payment_id || payload.data?.object?.payment_intent || payload.payload?.payment?.entity?.id;

    if (!providerOrderId && !providerPaymentId) {
      await this.recordWebhookEvent(pType, providerEventId, eventType, 'SKIPPED', payload);
      return { status: 'ignored', reason: 'No order or payment ID found' };
    }

    if (['payment.captured', 'checkout.session.completed', 'payment_intent.succeeded'].includes(eventType)) {
      const payment = await this.prisma.payment.findFirst({
        where: { OR: [{ providerOrderId }, { providerPaymentId }] },
        include: { booking: true }
      });

      if (!payment) {
        this.logger.error(`Payment record not found for provider order/payment: ${providerOrderId || providerPaymentId}`);
        await this.recordWebhookEvent(pType, providerEventId, eventType, 'NOT_FOUND', payload);
        return { status: 'error', reason: 'Payment not found' };
      }

      if (payment.status === PaymentStatus.CAPTURED) {
        await this.recordWebhookEvent(pType, providerEventId, eventType, 'ALREADY_PROCESSED', payload, payment.id);
        return { status: 'noop', reason: 'Already processed' };
      }

      const result = await this.prisma.$transaction(async (tx) => {
        const latestPayment = await tx.payment.findUnique({ where: { id: payment.id } });
        if (!this.canTransition(latestPayment.status, PaymentStatus.CAPTURED)) {
          return { status: 'noop', reason: `Invalid transition from ${latestPayment.status}` };
        }

        const updatedPayment = await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: PaymentStatus.CAPTURED,
            providerPaymentId: providerPaymentId || latestPayment.providerPaymentId,
          }
        });

        const updatedBooking = await tx.booking.update({
          where: {
            id: payment.bookingId,
            status: { in: [BookingStatus.PENDING] }
          },
          data: { status: BookingStatus.CONFIRMED }
        }).catch(() => null);

        return { payment: updatedPayment, booking: updatedBooking || payment.booking, transitionedBooking: !!updatedBooking };
      }, { isolationLevel: 'Serializable' });

      await this.recordWebhookEvent(pType, providerEventId, eventType, 'SUCCESS', payload, payment.id);

      this.eventEmitter.emit(Events.PAYMENT_CAPTURED, {
        paymentId: payment.id,
        bookingId: payment.bookingId,
        organizationId: payment.organizationId,
        userId: payment.booking.userId,
        amount: payment.amount,
      });

      if (result.transitionedBooking) {
        this.eventEmitter.emit(Events.BOOKING_CONFIRMED, {
          bookingId: payment.bookingId,
          organizationId: payment.organizationId,
          userId: payment.booking.userId,
          facilityName: 'facility',
          startTime: payment.booking.startTime,
        });
      }

      return { status: 'success' };
    }

    // Handle Refund webhooks
    if (['refund.processed', 'charge.refunded'].includes(eventType)) {
       const payment = await this.prisma.payment.findFirst({
        where: {
          OR: [
            { providerPaymentId: payload.payment_id || payload.data?.object?.payment_intent },
            { providerOrderId: providerOrderId }
          ]
        }
      });

      if (!payment) {
        await this.recordWebhookEvent(pType, providerEventId, eventType, 'NOT_FOUND', payload);
        return { status: 'ignored', reason: 'Payment for refund not found' };
      }

      if (payment.status === PaymentStatus.REFUNDED) {
         await this.recordWebhookEvent(pType, providerEventId, eventType, 'ALREADY_PROCESSED', payload, payment.id);
         return { status: 'noop', reason: 'Already refunded' };
      }

      const updatedPayment = await this.prisma.$transaction(async (tx) => {
         try {
           return await tx.payment.update({
             where: { id: payment.id, status: { not: PaymentStatus.REFUNDED } },
             data: { status: PaymentStatus.REFUNDED }
           });
         } catch (e) {
           return null;
         }
      }, { isolationLevel: 'Serializable' });

      if (updatedPayment) {
        await this.recordWebhookEvent(pType, providerEventId, eventType, 'SUCCESS', payload, payment.id);
        this.eventEmitter.emit(Events.PAYMENT_REFUNDED, {
          paymentId: updatedPayment.id,
          bookingId: updatedPayment.bookingId,
          organizationId: updatedPayment.organizationId,
          amount: updatedPayment.amount,
        });
      }

      return { status: 'success' };
    }

    await this.recordWebhookEvent(pType, providerEventId, eventType, 'UNHANDLED', payload);
    return { received: true };
  }

  private async recordWebhookEvent(provider: string, eventId: string, type: string, status: string, payload: any, paymentId?: string) {
    return this.prisma.paymentWebhookEvent.create({
        data: {
            provider,
            providerEventId: eventId,
            eventType: type,
            status,
            payload,
            paymentId,
        }
    }).catch(err => this.logger.error(`Failed to record webhook event: ${err.message}`));
  }

  async reconcilePayment(organizationId: string, paymentId: string) {
      const payment = await this.prisma.payment.findUnique({
          where: { id: paymentId, organizationId },
          include: { booking: true }
      });

      if (!payment) throw new NotFoundException('Payment not found');
      if (payment.status === PaymentStatus.CAPTURED) return payment;

      const provider = this.providerFactory.getProvider(payment.provider);
      if (!provider.getOrderStatus) return payment;

      const providerStatus = await provider.getOrderStatus(payment.providerOrderId!);

      if (providerStatus === 'paid' || providerStatus === 'succeeded') {
          return this.prisma.$transaction(async (tx) => {
              const updated = await tx.payment.update({
                  where: { id: paymentId },
                  data: { status: PaymentStatus.CAPTURED }
              });
              await tx.booking.update({
                  where: { id: payment.bookingId, status: BookingStatus.PENDING },
                  data: { status: BookingStatus.CONFIRMED }
              }).catch(() => null);
              return updated;
          }, { isolationLevel: 'Serializable' });
      }

      return payment;
  }

  async initiateRefund(
    organizationId: string,
    paymentId: string,
    reason?: string,
    amountMajor?: number,
  ) {
    const payment = await this.prisma.payment.findFirst({
      where: { id: paymentId, organizationId },
      include: { booking: true }
    });

    if (!payment) {
      throw new NotFoundException('Payment record not found');
    }

    if (payment.status !== PaymentStatus.CAPTURED) {
      throw new BadRequestException(`Only captured payments can be refunded. Current status: ${payment.status}`);
    }

    const originalAmount = Number(payment.amount);
    const refundMajor = amountMajor !== undefined ? Number(amountMajor) : originalAmount;
    if (refundMajor <= 0 || refundMajor > originalAmount) {
      throw new BadRequestException(
        `Invalid refund amount (${refundMajor}). Must be > 0 and <= ${originalAmount}`,
      );
    }

    const refundMinorUnits = Math.round(refundMajor * 100);
    const provider = this.providerFactory.getProvider(payment.provider);

    const updatedPayment = await this.prisma.$transaction(async (tx) => {
      const latest = await tx.payment.findUnique({ where: { id: paymentId } });
      if (latest.status === PaymentStatus.REFUNDED) {
         return null;
      }

      try {
        const refundResult = await provider.initiateRefund({
          paymentId: payment.providerPaymentId || payment.providerOrderId!,
          amount: refundMinorUnits,
          notes: { reason: reason || 'User requested', bookingId: payment.bookingId }
        });

        return await tx.payment.update({
          where: { id: paymentId, status: { not: PaymentStatus.REFUNDED } },
          data: {
            status: PaymentStatus.REFUNDED,
            metadata: {
              ...(payment.metadata as any || {}),
              refundId: refundResult.id,
              refundStatus: refundResult.status,
              refundedAmount: refundMajor,
              isPartialRefund: refundMajor < originalAmount,
            }
          }
        });
      } catch (error) {
        this.logger.error(`Refund failed for payment ${paymentId}`, error.stack);
        throw new BadRequestException('Failed to initiate refund with provider');
      }
    }, { isolationLevel: 'Serializable' });

    if (updatedPayment) {
      this.eventEmitter.emit(Events.PAYMENT_REFUNDED, {
        paymentId: updatedPayment.id,
        bookingId: updatedPayment.bookingId,
        organizationId: updatedPayment.organizationId,
        amount: refundMajor,
      });
      return updatedPayment;
    }

    return payment;
  }
}
