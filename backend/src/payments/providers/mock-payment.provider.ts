import { Injectable } from '@nestjs/common';
import {
  IPaymentProvider,
  CreateOrderOptions,
  PaymentOrder,
  RefundOptions,
  RefundResult,
} from '../interfaces/payment-provider.interface';
import * as crypto from 'crypto';

@Injectable()
export class MockPaymentProvider implements IPaymentProvider {
  async createOrder(options: CreateOrderOptions): Promise<PaymentOrder> {
    return {
      id: `order_mock_${crypto.randomUUID()}`,
      amount: options.amount,
      currency: options.currency,
    };
  }

  verifyWebhookSignature(rawBody: string, signature: string): boolean {
    const sig = (signature || '').toString();
    // In mock, allow deterministic valid_* test signatures without risking undefined crashes
    return sig.startsWith('valid_') || sig === 'mock_signature';
  }

  async verifyCheckout(data: any, expectedAmountMinorUnits: number): Promise<boolean> {
    const sig = (data?.signature || data?.providerSignature || '').toString();
    return sig.startsWith('valid_') || sig === 'mock_signature';
  }

  async initiateRefund(options: RefundOptions): Promise<RefundResult> {
    return {
      id: `ref_mock_${crypto.randomUUID()}`,
      status: 'processed',
    };
  }

  async getOrderStatus(orderId: string): Promise<string> {
    return 'paid'; // Always paid in mock for now
  }
}
