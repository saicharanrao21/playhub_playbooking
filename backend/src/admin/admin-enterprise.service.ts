import { Injectable, NotFoundException, BadRequestException, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/services/audit.service';
import { SAFE_USER_SELECT } from '../common/constants/safe-selects';
import {
  AccountStatus,
  BookingStatus,
  NotificationType,
  PaymentStatus,
  VenueStatus,
} from '@prisma/client';
import { PaymentsService } from '../payments/payments.service';
import { NotificationsService } from '../notifications/notifications.service';
import { QueueService } from '../queues/queue.service';
import { RedisService } from '../redis/redis.service';
import {
  AdminBroadcastNotificationDto,
  AdminCreateCouponDto,
  AdminLoyaltyAdjustDto,
  AdminRefundPaymentDto,
  AdminUpdateBookingStatusDto,
  AdminUpdateUserRoleDto,
  AdminUpdateUserStatusDto,
  AdminUpdateVenueStatusDto,
  AdminUpsertFeatureFlagDto,
  AdminUpsertSettingDto,
} from './dto/admin-enterprise.dto';

@Injectable()
export class AdminEnterpriseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    @Optional() private readonly paymentsService?: PaymentsService,
    @Optional() private readonly notificationsService?: NotificationsService,
    @Optional() private readonly queueService?: QueueService,
    @Optional() private readonly redisService?: RedisService,
  ) {}

  async listUsers(params: { q?: string; status?: AccountStatus; role?: string; skip?: number; take?: number }) {
    const where: any = {};
    if (params.status) where.status = params.status;
    if (params.role === 'PLATFORM_ADMIN') where.isPlatformAdmin = true;
    if (params.q) {
      where.OR = [
        { email: { contains: params.q, mode: 'insensitive' } },
        { fullName: { contains: params.q, mode: 'insensitive' } },
        { phoneNumber: { contains: params.q, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: {
          ...SAFE_USER_SELECT,
          createdAt: true,
          updatedAt: true,
          memberships: {
            include: {
              organization: { select: { id: true, name: true, slug: true } },
              roles: { select: { id: true, name: true } },
            },
          },
          _count: { select: { bookings: true, reviews: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: params.skip || 0,
        take: params.take || 25,
      }),
      this.prisma.user.count({ where }),
    ]);

    return { items, total };
  }

  async getUserDetails(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        ...SAFE_USER_SELECT,
        createdAt: true,
        updatedAt: true,
        memberships: { include: { organization: true, roles: true } },
        bookings: {
          take: 10,
          orderBy: { createdAt: 'desc' },
          include: {
            facility: { include: { venue: true } },
            payments: true,
          },
        },
        loyaltyAccount: true,
        wallet: true,
      },
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async updateUserStatus(adminId: string, userId: string, dto: AdminUpdateUserStatusDto) {
    if (adminId === userId && dto.status !== AccountStatus.ACTIVE) {
      throw new BadRequestException('Cannot suspend or ban your own admin account');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { status: dto.status },
      select: SAFE_USER_SELECT,
    });

    if (dto.status !== AccountStatus.ACTIVE) {
      await this.prisma.session.updateMany({
        where: { userId, isActive: true },
        data: { isActive: false, revokedAt: new Date() },
      });
    }

    await this.auditService.record({
      userId: adminId,
      action: 'admin:user_status_updated',
      resource: 'user',
      resourceId: userId,
      payload: { status: dto.status, reason: dto.reason },
      status: 'success',
    });

    return updated;
  }

  async updateUserRole(adminId: string, userId: string, dto: AdminUpdateUserRoleDto) {
    if (adminId === userId && !dto.isPlatformAdmin) {
      throw new BadRequestException('Cannot remove your own platform admin privileges');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        isPlatformAdmin: dto.isPlatformAdmin,
        platformRole: dto.isPlatformAdmin ? dto.platformRole || 'PLATFORM_ADMIN' : null,
      },
      select: SAFE_USER_SELECT,
    });

    await this.auditService.record({
      userId: adminId,
      action: 'admin:user_role_updated',
      resource: 'user',
      resourceId: userId,
      payload: dto,
      status: 'success',
    });

    return updated;
  }

  async listVenues(params: { status?: VenueStatus; cityId?: string; q?: string; skip?: number; take?: number }) {
    const where: any = {};
    if (params.status) where.status = params.status;
    if (params.cityId) where.cityId = params.cityId;
    if (params.q) {
      where.OR = [
        { name: { contains: params.q, mode: 'insensitive' } },
        { address: { contains: params.q, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.venue.findMany({
        where,
        include: {
          cityRel: true,
          business: { include: { organization: { select: { id: true, name: true, slug: true } } } },
          _count: { select: { facilities: true, reviews: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: params.skip || 0,
        take: params.take || 25,
      }),
      this.prisma.venue.count({ where }),
    ]);

    return { items, total };
  }

  async updateVenueStatus(adminId: string, venueId: string, dto: AdminUpdateVenueStatusDto) {
    const venue = await this.prisma.venue.update({
      where: { id: venueId },
      data: { status: dto.status },
      include: { business: true, cityRel: true },
    });

    await this.auditService.record({
      userId: adminId,
      organizationId: venue.business?.organizationId,
      action: 'admin:venue_status_updated',
      resource: 'venue',
      resourceId: venueId,
      payload: dto,
      status: 'success',
    });

    return venue;
  }

  async listBookings(params: { status?: BookingStatus; organizationId?: string; q?: string; skip?: number; take?: number }) {
    const where: any = {};
    if (params.status) where.status = params.status;
    if (params.organizationId) where.organizationId = params.organizationId;
    if (params.q) {
      where.OR = [
        { id: { contains: params.q, mode: 'insensitive' } },
        { user: { email: { contains: params.q, mode: 'insensitive' } } },
        { facility: { name: { contains: params.q, mode: 'insensitive' } } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.booking.findMany({
        where,
        include: {
          user: { select: SAFE_USER_SELECT },
          organization: { select: { id: true, name: true } },
          facility: { include: { venue: { select: { id: true, name: true } } } },
          payments: true,
        },
        orderBy: { createdAt: 'desc' },
        skip: params.skip || 0,
        take: params.take || 25,
      }),
      this.prisma.booking.count({ where }),
    ]);

    return { items, total };
  }

  async updateBookingStatus(adminId: string, bookingId: string, dto: AdminUpdateBookingStatusDto) {
    const booking = await this.prisma.booking.update({
      where: { id: bookingId },
      data: {
        status: dto.status,
        ...(dto.reason ? { cancelReason: dto.reason } : {}),
        ...(dto.status === BookingStatus.CANCELLED ? { cancelledAt: new Date() } : {}),
      },
      include: { facility: true, user: { select: SAFE_USER_SELECT } },
    });

    await this.auditService.record({
      userId: adminId,
      organizationId: booking.organizationId,
      action: 'admin:booking_status_updated',
      resource: 'booking',
      resourceId: bookingId,
      payload: dto,
      status: 'success',
    });

    return booking;
  }

  async listPayments(params: { status?: PaymentStatus; organizationId?: string; skip?: number; take?: number }) {
    const where: any = {};
    if (params.status) where.status = params.status;
    if (params.organizationId) where.organizationId = params.organizationId;

    const [items, total] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        include: {
          organization: { select: { id: true, name: true } },
          booking: {
            select: {
              id: true,
              status: true,
              startTime: true,
              user: { select: SAFE_USER_SELECT },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: params.skip || 0,
        take: params.take || 25,
      }),
      this.prisma.payment.count({ where }),
    ]);

    return { items, total };
  }

  async refundPayment(adminId: string, paymentId: string, dto: AdminRefundPaymentDto) {
    const payment = await this.prisma.payment.findUnique({ where: { id: paymentId } });
    if (!payment) throw new NotFoundException('Payment not found');
    if (!this.paymentsService) throw new BadRequestException('Payments service unavailable');

    const result = await this.paymentsService.initiateRefund(
      payment.organizationId,
      paymentId,
      dto.reason || 'Admin initiated refund',
      dto.amount,
    );

    await this.auditService.record({
      userId: adminId,
      organizationId: payment.organizationId,
      action: 'admin:payment_refunded',
      resource: 'payment',
      resourceId: paymentId,
      payload: dto,
      status: 'success',
    });

    return result;
  }

  async listCoupons(params: { skip?: number; take?: number }) {
    const [items, total] = await Promise.all([
      this.prisma.coupon.findMany({
        include: {
          organization: { select: { id: true, name: true } },
          _count: { select: { couponRedemptions: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: params.skip || 0,
        take: params.take || 25,
      }),
      this.prisma.coupon.count(),
    ]);
    return { items, total };
  }

  async createCoupon(adminId: string, dto: AdminCreateCouponDto) {
    const coupon = await this.prisma.coupon.create({
      data: {
        code: dto.code.trim().toUpperCase(),
        description: dto.description,
        discountType: dto.discountType,
        discountValue: dto.discountValue,
        maxDiscountAmount: dto.maxDiscount,
        minBookingAmount: dto.minBookingAmount ?? 0,
        totalRedemptionLimit: dto.maxUsageCount,
        organizationId: dto.organizationId || null,
        validFrom: new Date(dto.validFrom),
        validTo: new Date(dto.validTo),
        isActive: dto.isActive ?? true,
      },
    });
    await this.auditService.record({
      userId: adminId,
      action: 'admin:coupon_created',
      resource: 'coupon',
      resourceId: coupon.id,
      payload: { code: coupon.code },
      status: 'success',
    });
    return coupon;
  }

  async toggleCoupon(adminId: string, couponId: string, isActive: boolean) {
    const updated = await this.prisma.coupon.update({
      where: { id: couponId },
      data: { isActive },
    });
    await this.auditService.record({
      userId: adminId,
      action: 'admin:coupon_toggled',
      resource: 'coupon',
      resourceId: couponId,
      payload: { isActive },
      status: 'success',
    });
    return updated;
  }

  async listMemberships(params: { skip?: number; take?: number }) {
    const [memberships, plans, total] = await Promise.all([
      this.prisma.customerMembership.findMany({
        include: {
          user: { select: SAFE_USER_SELECT },
          plan: true,
          organization: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: params.skip || 0,
        take: params.take || 25,
      }),
      this.prisma.membershipPlan.findMany({
        include: { organization: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.customerMembership.count(),
    ]);
    return { items: memberships, plans, total };
  }

  async listLoyalty(params: { skip?: number; take?: number }) {
    const [transactions, accounts, total] = await Promise.all([
      this.prisma.loyaltyTransaction.findMany({
        include: { account: { include: { user: { select: SAFE_USER_SELECT } } } },
        orderBy: { createdAt: 'desc' },
        skip: params.skip || 0,
        take: params.take || 25,
      }),
      this.prisma.loyaltyAccount.findMany({
        include: { user: { select: SAFE_USER_SELECT } },
        orderBy: { pointsBalance: 'desc' },
        take: 25,
      }),
      this.prisma.loyaltyTransaction.count(),
    ]);
    return { transactions, topAccounts: accounts, total };
  }

  async adjustLoyalty(adminId: string, dto: AdminLoyaltyAdjustDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.userEmail.trim().toLowerCase() } });
    if (!user) throw new NotFoundException(`User not found: ${dto.userEmail}`);

    const result = await this.prisma.$transaction(async (tx) => {
      let account = await tx.loyaltyAccount.findUnique({ where: { userId: user.id } });
      if (!account) {
        account = await tx.loyaltyAccount.create({ data: { userId: user.id, pointsBalance: 0, lifetimeEarned: 0 } });
      }
      const nextPoints = Math.max(0, account.pointsBalance + dto.pointsDelta);
      const updated = await tx.loyaltyAccount.update({
        where: { id: account.id },
        data: {
          pointsBalance: nextPoints,
          ...(dto.pointsDelta > 0 ? { lifetimeEarned: { increment: dto.pointsDelta } } : {}),
        },
      });
      await tx.loyaltyTransaction.create({
        data: {
          accountId: account.id,
          userId: user.id,
          type: 'ADMIN_ADJUSTMENT',
          points: dto.pointsDelta,
          balanceAfter: nextPoints,
          referenceType: 'ADMIN',
          referenceId: adminId,
          metadata: { description: dto.description },
        },
      });
      return updated;
    });

    await this.auditService.record({
      userId: adminId,
      action: 'admin:loyalty_adjusted',
      resource: 'loyalty',
      resourceId: user.id,
      payload: dto,
      status: 'success',
    });

    return result;
  }

  async listNotifications(params: { skip?: number; take?: number }) {
    const [items, total] = await Promise.all([
      this.prisma.notification.findMany({
        include: { user: { select: SAFE_USER_SELECT } },
        orderBy: { createdAt: 'desc' },
        skip: params.skip || 0,
        take: params.take || 30,
      }),
      this.prisma.notification.count(),
    ]);
    return { items, total };
  }

  async broadcastNotification(adminId: string, dto: AdminBroadcastNotificationDto) {
    const where: any = { status: AccountStatus.ACTIVE };
    if (dto.audience === 'PARTNERS') {
      where.memberships = { some: {} };
    } else if (dto.audience === 'CUSTOMERS') {
      where.isPlatformAdmin = false;
      where.memberships = { none: {} };
    }

    const hqOrg = await this.prisma.organization.findFirst({ orderBy: { createdAt: 'asc' }, select: { id: true } });
    if (!hqOrg) {
      return { sentCount: 0, audience: dto.audience || 'ALL' };
    }

    const users = await this.prisma.user.findMany({
      where,
      select: { id: true },
      take: 500,
    });

    await this.prisma.notification.createMany({
      data: users.map((u) => ({
        organizationId: hqOrg.id,
        userId: u.id,
        type: NotificationType.SYSTEM_ALERT,
        title: dto.title,
        message: dto.body,
        data: { audience: dto.audience || 'ALL', sentBy: adminId },
      })),
    });

    await this.auditService.record({
      userId: adminId,
      action: 'admin:broadcast_notification',
      resource: 'notification',
      payload: { audience: dto.audience || 'ALL', recipients: users.length, title: dto.title },
      status: 'success',
    });

    return { sentCount: users.length, audience: dto.audience || 'ALL' };
  }

  async listRoles() {
    return this.prisma.role.findMany({
      include: {
        permissions: true,
        _count: { select: { memberships: true } },
      },
      orderBy: { name: 'asc' },
    });
  }

  async listPermissions() {
    return this.prisma.permission.findMany({ orderBy: [{ resource: 'asc' }, { action: 'asc' }] });
  }

  async listFeatureFlags() {
    return this.prisma.featureFlag.findMany({ orderBy: { key: 'asc' } });
  }

  async upsertFeatureFlag(adminId: string, dto: AdminUpsertFeatureFlagDto) {
    const key = dto.key.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '_');
    const flag = await this.prisma.featureFlag.upsert({
      where: { key },
      update: {
        name: dto.name,
        description: dto.description,
        isEnabled: dto.isEnabled,
        rolloutPercentage: dto.rolloutPercentage ?? 100,
        rules: dto.rules,
        updatedById: adminId,
      },
      create: {
        key,
        name: dto.name,
        description: dto.description,
        isEnabled: dto.isEnabled,
        rolloutPercentage: dto.rolloutPercentage ?? 100,
        rules: dto.rules,
        updatedById: adminId,
      },
    });

    await this.auditService.record({
      userId: adminId,
      action: 'admin:feature_flag_upserted',
      resource: 'feature_flag',
      resourceId: flag.key,
      payload: dto,
      status: 'success',
    });

    return flag;
  }

  async deleteFeatureFlag(adminId: string, key: string) {
    await this.prisma.featureFlag.delete({ where: { key } });
    await this.auditService.record({
      userId: adminId,
      action: 'admin:feature_flag_deleted',
      resource: 'feature_flag',
      resourceId: key,
      status: 'success',
    });
    return { deleted: true, key };
  }

  async listSettings(category?: string) {
    return this.prisma.platformSetting.findMany({
      where: category ? { category } : undefined,
      orderBy: [{ category: 'asc' }, { key: 'asc' }],
    });
  }

  async upsertSetting(adminId: string, key: string, dto: AdminUpsertSettingDto) {
    const setting = await this.prisma.platformSetting.upsert({
      where: { key },
      update: {
        value: dto.value,
        ...(dto.category ? { category: dto.category } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.isPublic !== undefined ? { isPublic: dto.isPublic } : {}),
        updatedById: adminId,
      },
      create: {
        key,
        value: dto.value,
        category: dto.category || 'GENERAL',
        description: dto.description,
        isPublic: dto.isPublic ?? false,
        updatedById: adminId,
      },
    });

    await this.auditService.record({
      userId: adminId,
      action: 'admin:platform_setting_updated',
      resource: 'platform_setting',
      resourceId: key,
      payload: { category: setting.category, isPublic: setting.isPublic },
      status: 'success',
    });

    return setting;
  }

  async getSystemInfrastructureHealth() {
    let dbHealthy = false;
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      dbHealthy = true;
    } catch {
      dbHealthy = false;
    }

    const redisHealthy = this.redisService ? await this.redisService.isHealthy() : false;
    const redisStatus = {
      enabled: Boolean(this.redisService?.getClient()),
      connected: redisHealthy,
    };
    const queueHealth = this.queueService ? await this.queueService.getQueueHealth() : null;

    return {
      status: dbHealthy ? 'HEALTHY' : 'DEGRADED',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      nodeVersion: process.version,
      environment: process.env.NODE_ENV || 'development',
      database: { connected: dbHealthy },
      redis: redisStatus,
      queues: queueHealth,
    };
  }
}
