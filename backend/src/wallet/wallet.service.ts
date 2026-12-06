import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Decimal } from '@prisma/client/runtime/library';

@Injectable()
export class WalletService {
  constructor(private readonly prisma: PrismaService) {}

  async getOrCreateWallet(userId: string) {
    let wallet = await this.prisma.wallet.findUnique({ where: { userId } });
    if (!wallet) {
      wallet = await this.prisma.wallet.create({
        data: { userId, balance: new Decimal(0), currency: 'INR' },
      });
    }
    return wallet;
  }

  async getWalletSummary(userId: string, skip = 0, take = 20) {
    const wallet = await this.getOrCreateWallet(userId);
    const [transactions, total] = await Promise.all([
      this.prisma.walletTransaction.findMany({
        where: { walletId: wallet.id },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.walletTransaction.count({ where: { walletId: wallet.id } }),
    ]);

    return {
      wallet,
      transactions,
      totalTransactions: total,
    };
  }

  async creditWallet(
    userId: string,
    amount: number,
    type: 'TOPUP' | 'CREDIT' | 'REFUND' = 'TOPUP',
    referenceId?: string,
    description?: string,
    idempotencyKey?: string,
  ) {
    if (amount <= 0) {
      throw new BadRequestException('Credit amount must be positive');
    }

    return this.prisma.$transaction(async (tx) => {
      if (idempotencyKey) {
        const existing = await tx.walletTransaction.findUnique({
          where: { idempotencyKey },
        });
        if (existing) {
          const wallet = await tx.wallet.findUnique({ where: { userId } });
          return { wallet, transaction: existing };
        }
      }

      let wallet = await tx.wallet.findUnique({ where: { userId } });
      if (!wallet) {
        wallet = await tx.wallet.create({
          data: { userId, balance: new Decimal(0), currency: 'INR' },
        });
      }

      const nextBalance = new Decimal(wallet.balance).plus(amount);
      const updatedWallet = await tx.wallet.update({
        where: { id: wallet.id },
        data: { balance: nextBalance },
      });

      const txRecord = await tx.walletTransaction.create({
        data: {
          walletId: wallet.id,
          userId,
          type,
          amount: new Decimal(amount),
          balanceAfter: nextBalance,
          referenceId: referenceId || null,
          description: description || `Wallet ${type.toLowerCase()}`,
          idempotencyKey: idempotencyKey || null,
        },
      });

      return { wallet: updatedWallet, transaction: txRecord };
    }, { isolationLevel: 'Serializable' });
  }

  async debitWallet(
    userId: string,
    amount: number,
    referenceId?: string,
    description?: string,
    idempotencyKey?: string,
  ) {
    if (amount <= 0) {
      throw new BadRequestException('Debit amount must be positive');
    }

    return this.prisma.$transaction(async (tx) => {
      if (idempotencyKey) {
        const existing = await tx.walletTransaction.findUnique({
          where: { idempotencyKey },
        });
        if (existing) {
          const wallet = await tx.wallet.findUnique({ where: { userId } });
          return { wallet, transaction: existing };
        }
      }

      const wallet = await tx.wallet.findUnique({ where: { userId } });
      if (!wallet || Number(wallet.balance) < amount) {
        throw new BadRequestException('Insufficient wallet balance');
      }

      const nextBalance = new Decimal(wallet.balance).minus(amount);
      const updatedWallet = await tx.wallet.update({
        where: { id: wallet.id },
        data: { balance: nextBalance },
      });

      const txRecord = await tx.walletTransaction.create({
        data: {
          walletId: wallet.id,
          userId,
          type: 'DEBIT',
          amount: new Decimal(amount),
          balanceAfter: nextBalance,
          referenceId: referenceId || null,
          description: description || 'Wallet booking payment',
          idempotencyKey: idempotencyKey || null,
        },
      });

      return { wallet: updatedWallet, transaction: txRecord };
    }, { isolationLevel: 'Serializable' });
  }
}
