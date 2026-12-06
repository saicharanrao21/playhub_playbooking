import { Injectable, Logger, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
const Stripe = require('stripe');
import {
  IPaymentProvider,
  CreateOrderOptions,
  PaymentOrder,
  RefundOptions,
  RefundResult,
} from '../interfaces/payment-provider.interface';

@Injectable()
export class StripePaymentProvider implements IPaymentProvider {
  private readonly logger = new Logger(StripePaymentProvider.name);
  private stripe: any;

  constructor(private configService: ConfigService) {
    const secretKey = this.configService.get<string>('STRIPE_SECRET_KEY');
    if (secretKey) {
      this.stripe = new Stripe(secretKey, {
        apiVersion: '2023-10-16' as any,
      });
    }
  }

  async createOrder(options: CreateOrderOptions): Promise<PaymentOrder> {
    if (!this.stripe) {
      throw new InternalServerErrorException('Stripe provider not initialized');
    }
    try {
      const intent = await this.stripe.paymentIntents.create({
        amount: options.amount,
        currency: options.currency.toLowerCase(),
        description: `Booking ${options.receipt}`,
        metadata: {
          ...options.notes,
          ...options.metadata,
          receipt: options.receipt,
        },
      });

      return {
        id: intent.id,
        amount: intent.amount,
        currency: intent.currency.toUpperCase(),
        providerMetadata: {
          paymentIntentId: intent.id,
          clientSecret: intent.client_secret,
        },
      };
    } catch (error) {
      this.logger.error('Failed to create Stripe PaymentIntent', error.stack);
      throw error;
    }
  }

  verifyWebhookSignature(rawBody: string, signature: string): boolean {
    const secret = this.configService.get<string>('STRIPE_WEBHOOK_SECRET');
    if (!secret) {
      this.logger.error('STRIPE_WEBHOOK_SECRET is not configured');
      return false;
    }

    try {
      this.stripe.webhooks.constructEvent(rawBody, signature, secret);
      return true;
    } catch (err) {
      this.logger.warn(`Stripe webhook signature verification failed: ${err.message}`);
      return false;
    }
  }

  async verifyCheckout(data: any, expectedAmountMinorUnits: number): Promise<boolean> {
    if (!this.stripe) {
      throw new InternalServerErrorException('Stripe provider not initialized');
    }
    try {
      const intent = await this.stripe.paymentIntents.retrieve(data.providerPaymentId);
      // Authoritative check of status and amount
      return intent.status === 'succeeded' && intent.amount === expectedAmountMinorUnits;
    } catch (error) {
      this.logger.error('Stripe PaymentIntent retrieval failed', error.stack);
      return false;
    }
  }

  async initiateRefund(options: RefundOptions): Promise<RefundResult> {
    if (!this.stripe) {
      throw new InternalServerErrorException('Stripe provider not initialized');
    }
    try {
      const refund = await this.stripe.refunds.create({
        payment_intent: options.paymentId,
        amount: options.amount,
        metadata: options.notes,
      });

      return {
        id: refund.id,
        status: refund.status as string,
      };
    } catch (error) {
      this.logger.error('Failed to initiate Stripe refund', error.stack);
      throw error;
    }
  }

  async getOrderStatus(orderId: string): Promise<string> {
    // orderId in Stripe context for our wrapper might be paymentIntentId
    if (!this.stripe) {
        throw new InternalServerErrorException('Stripe provider not initialized');
    }
    try {
      const intent = await this.stripe.paymentIntents.retrieve(orderId);
      return intent.status;
    } catch (error) {
      this.logger.error(`Failed to fetch Stripe status for ${orderId}`, error.stack);
      throw error;
    }
  }
}
