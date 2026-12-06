import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceService } from './finance.service';
import { RequestPayoutDto } from './dto/request-payout.dto';
import { PayoutStatus, KYCStatus, FinancialTransactionType } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { AuditService } from '../common/services/audit.service';

@Injectable()
export class PayoutService {
  private readonly logger = new Logger(PayoutService.name);

  constructor(
    private prisma: PrismaService,
    private financeService: FinanceService,
    private auditService: AuditService,
  ) {}

  async initiatePayout(organizationId: string, dto: RequestPayoutDto, requestedById?: string) {
    const { amount, settlementId } = dto;

    // 1. Verify Partner KYC Status
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
    });

    if (!org) throw new NotFoundException('Organization not found');

    if (org.kycStatus !== KYCStatus.APPROVED) {
      throw new ForbiddenException(
        `Payouts require APPROVED KYC status. Current KYC status: ${org.kycStatus}`,
      );
    }

    // 2. Verify Bank Details present
    if (!org.accountNumber || !org.ifscCode || !org.accountHolderName) {
      throw new BadRequestException('Settlement bank details (Account number, IFSC) are incomplete');
    }

    const idempotencyKey = `payout_${organizationId}_${Date.now()}`;
    const activeProvider = process.env.PAYOUT_PROVIDER || 'BANK_TRANSFER';

    // 3 & 4. Verify balance AND create Payout + Ledger atomically inside Serializable tx
    return this.prisma.$transaction(async (tx) => {
      const [payableAgg, activePayouts] = await Promise.all([
        tx.ledgerEntry.aggregate({
          where: { organizationId, account: 'PARTNER_PAYABLE' },
          _sum: { credit: true, debit: true },
        }),
        tx.payout.aggregate({
          where: { organizationId, status: { in: [PayoutStatus.PENDING, PayoutStatus.PROCESSING] } },
          _sum: { amount: true },
        }),
      ]);

      const availableBalance =
        Number(payableAgg._sum.credit || 0) -
        Number(payableAgg._sum.debit || 0) -
        Number(activePayouts._sum.amount || 0);

      if (amount > availableBalance) {
        throw new BadRequestException(
          `Requested payout amount (₹${amount}) exceeds available payable balance (₹${availableBalance})`,
        );
      }

      const payout = await tx.payout.create({
        data: {
          organizationId,
          settlementId: settlementId || null,
          amount: new Decimal(amount),
          currency: 'INR',
          status: PayoutStatus.PROCESSING,
          provider: activeProvider,
          initiatedAt: new Date(),
          metadata: { requestedById },
        },
      });

      // Create PAYOUT FinancialTransaction
      const finTx = await tx.financialTransaction.create({
        data: {
          organizationId,
          createdById: requestedById,
          payoutId: payout.id,
          settlementId: settlementId || null,
          type: FinancialTransactionType.PAYOUT,
          amount: new Decimal(amount),
          currency: 'INR',
          description: `Payout #${payout.id} initiated to bank account ${org.accountNumber.slice(-4)}`,
          idempotencyKey,
        },
      });

      // Double-Entry Ledger: Debit PARTNER_PAYABLE (reducing liability), Credit PAYOUT_PENDING
      await tx.ledgerEntry.create({
        data: {
          financialTransactionId: finTx.id,
          account: 'PARTNER_PAYABLE',
          debit: new Decimal(amount),
          credit: 0,
          organizationId,
        },
      });

      await tx.ledgerEntry.create({
        data: {
          financialTransactionId: finTx.id,
          account: 'PAYOUT_PENDING',
          debit: 0,
          credit: new Decimal(amount),
          organizationId,
        },
      });

      await this.auditService.record({
        userId: requestedById,
        organizationId,
        action: 'finance:payout_initiated',
        resource: 'payout',
        resourceId: payout.id,
        payload: { amount, settlementId, availableBalanceBefore: availableBalance },
        status: 'success',
      });

      return payout;
    }, { isolationLevel: 'Serializable' });
  }

  async completePayout(payoutId: string, providerReference: string, adminId?: string) {
    const payout = await this.prisma.payout.findUnique({ where: { id: payoutId } });
    if (!payout) throw new NotFoundException('Payout not found');

    if (payout.status === PayoutStatus.COMPLETED) return payout;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.payout.update({
        where: { id: payoutId },
        data: {
          status: PayoutStatus.COMPLETED,
          providerReference,
          completedAt: new Date(),
        },
      });

      // Find the Payout transaction to resolve clearing
      const finTx = await tx.financialTransaction.findFirst({
        where: { payoutId },
      });

      if (finTx) {
        // Debit PAYOUT_PENDING, Credit PAYMENT_CLEARING
        await tx.ledgerEntry.create({
          data: {
            financialTransactionId: finTx.id,
            account: 'PAYOUT_PENDING',
            debit: payout.amount,
            credit: 0,
            organizationId: payout.organizationId,
          },
        });
        await tx.ledgerEntry.create({
          data: {
            financialTransactionId: finTx.id,
            account: 'PAYMENT_CLEARING',
            debit: 0,
            credit: payout.amount,
            organizationId: payout.organizationId,
          },
        });
      }

      await this.auditService.record({
        userId: adminId,
        organizationId: payout.organizationId,
        action: 'finance:payout_completed',
        resource: 'payout',
        resourceId: payoutId,
        payload: { providerReference },
        status: 'success',
      });

      return updated;
    });
  }

  async failPayout(payoutId: string, reason: string, adminId?: string) {
    const payout = await this.prisma.payout.findUnique({ where: { id: payoutId } });
    if (!payout) throw new NotFoundException('Payout not found');

    if (payout.status === PayoutStatus.FAILED) return payout;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.payout.update({
        where: { id: payoutId },
        data: {
          status: PayoutStatus.FAILED,
          failureReason: reason,
        },
      });

      // Safely restore partner payable balance via reversal entries!
      const finTx = await tx.financialTransaction.findFirst({
        where: { payoutId },
      });

      if (finTx) {
        // Debit PAYOUT_PENDING, Credit PARTNER_PAYABLE (restoring partner payable!)
        await tx.ledgerEntry.create({
          data: {
            financialTransactionId: finTx.id,
            account: 'PAYOUT_PENDING',
            debit: payout.amount,
            credit: 0,
            organizationId: payout.organizationId,
          },
        });
        await tx.ledgerEntry.create({
          data: {
            financialTransactionId: finTx.id,
            account: 'PARTNER_PAYABLE',
            debit: 0,
            credit: payout.amount,
            organizationId: payout.organizationId,
          },
        });
      }

      await this.auditService.record({
        userId: adminId,
        organizationId: payout.organizationId,
        action: 'finance:payout_failed',
        resource: 'payout',
        resourceId: payoutId,
        payload: { reason },
        status: 'success',
      });

      return updated;
    });
  }

  async getPayouts(organizationId: string) {
    return this.prisma.payout.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      include: { settlement: true },
    });
  }

  async getAllPayouts() {
    return this.prisma.payout.findMany({
      orderBy: { createdAt: 'desc' },
      include: { organization: true, settlement: true },
    });
  }
}
