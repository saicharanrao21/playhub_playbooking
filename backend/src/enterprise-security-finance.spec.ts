import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, BadRequestException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from './common/guards/permissions.guard';
import { AuditInterceptor } from './common/interceptors/audit.interceptor';
import { ChatService } from './chat/chat.service';
import { PaymentsService } from './payments/payments.service';
import { WalletService } from './wallet/wallet.service';
import { ReviewsService } from './reviews/reviews.service';
import { ConnectorRegistryService } from './connectors/connector-registry.service';
import { PaymentProviderFactory } from './payments/providers/payment-provider.factory';
import { PrismaService } from './prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PaymentProvider, PaymentStatus } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';

describe('Enterprise Security, Finance, Wallet & Connector Controls', () => {
  it('PermissionsGuard should allow isPlatformAdmin even when permissions array is empty', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(['booking:read']),
    } as unknown as Reflector;
    const guard = new PermissionsGuard(reflector);

    const allowed = guard.canActivate({
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({
          user: { userId: 'u-admin', isPlatformAdmin: true, roles: [], permissions: [] },
        }),
      }),
    } as any);

    expect(allowed).toBe(true);
  });

  it('AuditInterceptor should recursively redact nested secrets and financial identifiers', () => {
    const interceptor = new AuditInterceptor({} as any);
    const sanitized = (interceptor as any)._sanitize({
      user: {
        email: 'a@b.com',
        passwordHash: 'secret_hash',
        bank: { accountNumber: '1234567890', panNumber: 'ABCDE1234F', token: 'tok' },
      },
      items: [{ accessToken: 'jwt-123', publicNote: 'ok' }],
    });

    expect(sanitized.user.passwordHash).toBe('[REDACTED]');
    expect(sanitized.user.bank.accountNumber).toBe('[REDACTED]');
    expect(sanitized.user.bank.panNumber).toBe('[REDACTED]');
    expect(sanitized.user.bank.token).toBe('[REDACTED]');
    expect(sanitized.items[0].accessToken).toBe('[REDACTED]');
    expect(sanitized.items[0].publicNote).toBe('ok');
  });

  it('ChatService.validateMatchAccess must deny arbitrary third-party users without booking or org membership', async () => {
    const mockPrisma: any = {
      user: { findUnique: jest.fn().mockResolvedValue({ id: 'stranger', isPlatformAdmin: false }) },
      booking: { findFirst: jest.fn().mockResolvedValue(null) },
      matchConversation: { findUnique: jest.fn().mockResolvedValue({ organizationId: 'org-1' }) },
      membership: { findFirst: jest.fn().mockResolvedValue(null) },
    };

    const service = new ChatService(mockPrisma, { emit: jest.fn() } as any);
    const allowed = await service.validateMatchAccess('stranger', 'match-xyz');
    expect(allowed).toBe(false);
  });

  it('PaymentsService.initiateRefund converts INR amount to minor units (* 100) and supports partial refund', async () => {
    const mockProvider = {
      initiateRefund: jest.fn().mockResolvedValue({ id: 'rfnd_1', status: 'processed' }),
    };
    const mockFactory = { getProvider: jest.fn().mockReturnValue(mockProvider) };
    const mockPrisma: any = {
      payment: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'pay-1',
          organizationId: 'org-1',
          bookingId: 'book-1',
          amount: new Decimal(1200),
          status: PaymentStatus.CAPTURED,
          provider: PaymentProvider.RAZORPAY,
          providerPaymentId: 'rzp_pay_1',
          metadata: {},
        }),
        findUnique: jest.fn().mockResolvedValue({
          id: 'pay-1',
          status: PaymentStatus.CAPTURED,
        }),
        update: jest.fn().mockImplementation((args) => Promise.resolve({ id: 'pay-1', ...args.data })),
      },
      $transaction: jest.fn((cb) => cb(mockPrisma)),
    };

    const payments = new PaymentsService(
      mockPrisma,
      mockFactory as any,
      { emit: jest.fn() } as any,
      mockProvider as any,
    );

    const res = await payments.initiateRefund('org-1', 'pay-1', 'Partial weather cancellation', 600);
    expect(mockProvider.initiateRefund).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 60000 }),
    );
    expect(res.status).toBe(PaymentStatus.REFUNDED);
    expect((res.metadata as any).refundedAmount).toBe(600);
    expect((res.metadata as any).isPartialRefund).toBe(true);
  });

  it('WalletService credits and rejects overdraft atomically', async () => {
    const mockPrisma: any = {
      wallet: {
        findUnique: jest.fn().mockResolvedValue({ id: 'w-1', userId: 'u-1', balance: new Decimal(250) }),
        update: jest.fn(),
      },
      walletTransaction: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest.fn((cb) => cb(mockPrisma)),
    };
    const wallet = new WalletService(mockPrisma);

    await expect(wallet.debitWallet('u-1', 500, 'b-1')).rejects.toThrow(BadRequestException);
  });

  it('PaymentProviderFactory blocks MOCK gateway in production', () => {
    const config = { get: jest.fn().mockReturnValue('production') } as unknown as ConfigService;
    const factory = new PaymentProviderFactory(config, {} as any, {} as any, {} as any);
    expect(() => factory.getProvider(PaymentProvider.MOCK)).toThrow(ForbiddenException);
  });

  it('ConnectorRegistryService returns all 10 categories and detects unconfigured secrets honestly', async () => {
    const mockPrisma: any = {
      connectorConfig: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const mockConfig: any = {
      get: jest.fn().mockImplementation((k: string) => (k === 'NODE_ENV' ? 'development' : undefined)),
    };
    const registry = new ConnectorRegistryService(mockPrisma, mockConfig, { record: jest.fn() } as any);
    const list = await registry.listAllConnectors();

    expect(list.length).toBe(10);
    const emailConnector = list.find((c) => c.category === 'EMAIL');
    expect(emailConnector?.activeConfigured).toBe(false);
    expect(emailConnector?.healthStatus).toBe('UNCONFIGURED');
  });

  it('ReviewsService recomputes Venue averageRating and reviewCount after moderation', async () => {
    const mockPrisma: any = {
      review: {
        findUnique: jest.fn().mockResolvedValue({ id: 'rev-1', venueId: 'v-1' }),
        update: jest.fn().mockResolvedValue({ id: 'rev-1', status: 'HIDDEN' }),
        aggregate: jest.fn().mockResolvedValue({ _avg: { rating: 4.5 }, _count: { rating: 2 } }),
      },
      venue: { update: jest.fn() },
      $transaction: jest.fn((cb) => cb(mockPrisma)),
    };
    const reviews = new ReviewsService(mockPrisma);
    await reviews.moderateReview('rev-1', { status: 'HIDDEN', moderationNotes: 'Spam' });
    expect(mockPrisma.venue.update).toHaveBeenCalledWith({
      where: { id: 'v-1' },
      data: { averageRating: 4.5, reviewCount: 2 },
    });
  });
});
