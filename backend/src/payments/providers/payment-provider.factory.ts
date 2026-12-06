import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IPaymentProvider } from '../interfaces/payment-provider.interface';
import { RazorpayPaymentProvider } from './razorpay-payment.provider';
import { StripePaymentProvider } from './stripe-payment.provider';
import { MockPaymentProvider } from './mock-payment.provider';
import { PaymentProvider } from '@prisma/client';

@Injectable()
export class PaymentProviderFactory {
  constructor(
    private configService: ConfigService,
    private razorpayProvider: RazorpayPaymentProvider,
    private stripeProvider: StripePaymentProvider,
    private mockProvider: MockPaymentProvider,
  ) {}

  getProvider(type: PaymentProvider): IPaymentProvider {
    if (type === PaymentProvider.MOCK && this.configService.get('NODE_ENV') === 'production') {
      throw new ForbiddenException('Mock payment provider is not allowed in production');
    }

    switch (type) {
      case PaymentProvider.RAZORPAY:
        return this.razorpayProvider;
      case PaymentProvider.STRIPE:
        return this.stripeProvider;
      case PaymentProvider.MOCK:
        return this.mockProvider;
      case PaymentProvider.CASHFREE:
        throw new ServiceUnavailableException(
          'Cashfree gateway requires CASHFREE_APP_ID and CASHFREE_SECRET_KEY connector credentials.',
        );
      case PaymentProvider.PAYTM:
        throw new ServiceUnavailableException(
          'Paytm gateway requires PAYTM_MID and PAYTM_MERCHANT_KEY connector credentials.',
        );
      case PaymentProvider.PAYU:
        throw new ServiceUnavailableException(
          'PayU gateway requires PAYU_MERCHANT_KEY and PAYU_MERCHANT_SALT connector credentials.',
        );
      case PaymentProvider.WALLET:
        throw new BadRequestException(
          'Wallet payments settle directly through WalletService rather than an external checkout order.',
        );
      default:
        throw new BadRequestException(`Unsupported payment provider: ${type}`);
    }
  }
}
