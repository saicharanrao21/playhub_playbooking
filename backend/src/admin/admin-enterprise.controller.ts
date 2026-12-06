import {
  Controller,
  Get,
  Post,
  Patch,
  Put,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PlatformAdminGuard } from '../common/guards/platform-admin.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { UserIdentity } from '../common/interfaces/user-identity.interface';
import { PaginationDto } from '../common/dto/pagination.dto';
import { AccountStatus, BookingStatus, PaymentStatus, VenueStatus } from '@prisma/client';
import { AdminEnterpriseService } from './admin-enterprise.service';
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

@ApiTags('admin-enterprise')
@Controller('admin')
@UseGuards(JwtAuthGuard, PlatformAdminGuard)
@ApiBearerAuth()
export class AdminEnterpriseController {
  constructor(private readonly service: AdminEnterpriseService) {}

  @Get('users')
  @ApiOperation({ summary: 'List platform users and customers' })
  @ApiQuery({ name: 'q', required: false })
  @ApiQuery({ name: 'status', enum: AccountStatus, required: false })
  listUsers(
    @Query() pagination: PaginationDto,
    @Query('q') q?: string,
    @Query('status') status?: AccountStatus,
    @Query('role') role?: string,
  ) {
    return this.service.listUsers({
      q,
      status,
      role,
      skip: pagination.skip,
      take: pagination.limit,
    });
  }

  @Get('users/:id')
  @ApiOperation({ summary: 'Get user details across bookings, payments, memberships and wallet' })
  getUserDetails(@Param('id') id: string) {
    return this.service.getUserDetails(id);
  }

  @Patch('users/:id/status')
  @ApiOperation({ summary: 'Update user status (ACTIVE, SUSPENDED, BANNED)' })
  updateUserStatus(
    @CurrentUser() admin: UserIdentity,
    @Param('id') id: string,
    @Body() dto: AdminUpdateUserStatusDto,
  ) {
    return this.service.updateUserStatus(admin.userId, id, dto);
  }

  @Patch('users/:id/role')
  @ApiOperation({ summary: 'Assign or revoke platform admin access' })
  updateUserRole(
    @CurrentUser() admin: UserIdentity,
    @Param('id') id: string,
    @Body() dto: AdminUpdateUserRoleDto,
  ) {
    return this.service.updateUserRole(admin.userId, id, dto);
  }

  @Get('venues')
  @ApiOperation({ summary: 'List all platform venues across partner organizations' })
  listVenues(
    @Query() pagination: PaginationDto,
    @Query('status') status?: VenueStatus,
    @Query('cityId') cityId?: string,
    @Query('q') q?: string,
  ) {
    return this.service.listVenues({
      status,
      cityId,
      q,
      skip: pagination.skip,
      take: pagination.limit,
    });
  }

  @Patch('venues/:id/status')
  @ApiOperation({ summary: 'Approve, pause, or reject venue visibility' })
  updateVenueStatus(
    @CurrentUser() admin: UserIdentity,
    @Param('id') id: string,
    @Body() dto: AdminUpdateVenueStatusDto,
  ) {
    return this.service.updateVenueStatus(admin.userId, id, dto);
  }

  @Get('bookings')
  @ApiOperation({ summary: 'List global platform bookings' })
  listBookings(
    @Query() pagination: PaginationDto,
    @Query('status') status?: BookingStatus,
    @Query('organizationId') organizationId?: string,
    @Query('q') q?: string,
  ) {
    return this.service.listBookings({
      status,
      organizationId,
      q,
      skip: pagination.skip,
      take: pagination.limit,
    });
  }

  @Patch('bookings/:id/status')
  @ApiOperation({ summary: 'Override booking status as platform administrator' })
  updateBookingStatus(
    @CurrentUser() admin: UserIdentity,
    @Param('id') id: string,
    @Body() dto: AdminUpdateBookingStatusDto,
  ) {
    return this.service.updateBookingStatus(admin.userId, id, dto);
  }

  @Get('payments')
  @ApiOperation({ summary: 'List global payment records' })
  listPayments(
    @Query() pagination: PaginationDto,
    @Query('status') status?: PaymentStatus,
    @Query('organizationId') organizationId?: string,
  ) {
    return this.service.listPayments({
      status,
      organizationId,
      skip: pagination.skip,
      take: pagination.limit,
    });
  }

  @Post('payments/:id/refund')
  @ApiOperation({ summary: 'Initiate platform refund on a captured payment' })
  refundPayment(
    @CurrentUser() admin: UserIdentity,
    @Param('id') id: string,
    @Body() dto: AdminRefundPaymentDto,
  ) {
    return this.service.refundPayment(admin.userId, id, dto);
  }

  @Get('coupons')
  @ApiOperation({ summary: 'List platform and partner promo coupons' })
  listCoupons(@Query() pagination: PaginationDto) {
    return this.service.listCoupons({ skip: pagination.skip, take: pagination.limit });
  }

  @Post('coupons')
  @ApiOperation({ summary: 'Create platform coupon' })
  createCoupon(@CurrentUser() admin: UserIdentity, @Body() dto: AdminCreateCouponDto) {
    return this.service.createCoupon(admin.userId, dto);
  }

  @Patch('coupons/:id/toggle')
  @ApiOperation({ summary: 'Enable or disable coupon' })
  toggleCoupon(
    @CurrentUser() admin: UserIdentity,
    @Param('id') id: string,
    @Body('isActive') isActive: boolean,
  ) {
    return this.service.toggleCoupon(admin.userId, id, Boolean(isActive));
  }

  @Get('memberships')
  @ApiOperation({ summary: 'List customer memberships and available plans' })
  listMemberships(@Query() pagination: PaginationDto) {
    return this.service.listMemberships({ skip: pagination.skip, take: pagination.limit });
  }

  @Get('loyalty')
  @ApiOperation({ summary: 'List loyalty transactions and top accounts' })
  listLoyalty(@Query() pagination: PaginationDto) {
    return this.service.listLoyalty({ skip: pagination.skip, take: pagination.limit });
  }

  @Post('loyalty/adjust')
  @ApiOperation({ summary: 'Adjust user loyalty points' })
  adjustLoyalty(@CurrentUser() admin: UserIdentity, @Body() dto: AdminLoyaltyAdjustDto) {
    return this.service.adjustLoyalty(admin.userId, dto);
  }

  @Get('notifications')
  @ApiOperation({ summary: 'List recent platform notifications' })
  listNotifications(@Query() pagination: PaginationDto) {
    return this.service.listNotifications({ skip: pagination.skip, take: pagination.limit });
  }

  @Post('notifications/broadcast')
  @ApiOperation({ summary: 'Broadcast notification to platform users' })
  broadcastNotification(
    @CurrentUser() admin: UserIdentity,
    @Body() dto: AdminBroadcastNotificationDto,
  ) {
    return this.service.broadcastNotification(admin.userId, dto);
  }

  @Get('roles')
  @ApiOperation({ summary: 'List RBAC roles with attached permissions' })
  listRoles() {
    return this.service.listRoles();
  }

  @Get('permissions')
  @ApiOperation({ summary: 'List granular RBAC permissions catalog' })
  listPermissions() {
    return this.service.listPermissions();
  }

  @Get('feature-flags')
  @ApiOperation({ summary: 'List platform feature flags' })
  listFeatureFlags() {
    return this.service.listFeatureFlags();
  }

  @Post('feature-flags')
  @ApiOperation({ summary: 'Create or update a feature flag' })
  upsertFeatureFlag(
    @CurrentUser() admin: UserIdentity,
    @Body() dto: AdminUpsertFeatureFlagDto,
  ) {
    return this.service.upsertFeatureFlag(admin.userId, dto);
  }

  @Delete('feature-flags/:key')
  @ApiOperation({ summary: 'Delete a feature flag' })
  deleteFeatureFlag(@CurrentUser() admin: UserIdentity, @Param('key') key: string) {
    return this.service.deleteFeatureFlag(admin.userId, key);
  }

  @Get('settings')
  @ApiOperation({ summary: 'List platform configuration settings' })
  listSettings(@Query('category') category?: string) {
    return this.service.listSettings(category);
  }

  @Put('settings/:key')
  @ApiOperation({ summary: 'Create or update a platform configuration setting' })
  upsertSetting(
    @CurrentUser() admin: UserIdentity,
    @Param('key') key: string,
    @Body() dto: AdminUpsertSettingDto,
  ) {
    return this.service.upsertSetting(admin.userId, key, dto);
  }

  @Get('system/health')
  @ApiOperation({ summary: 'Live infrastructure status (Database, Redis, Queues, Runtime)' })
  getSystemHealth() {
    return this.service.getSystemInfrastructureHealth();
  }
}

@ApiTags('platform')
@Controller('platform')
export class PlatformConfigController {
  constructor(private readonly service: AdminEnterpriseService) {}

  @Public()
  @Get('flags')
  @ApiOperation({ summary: 'Get active feature flags for mobile & web clients' })
  async getPublicFlags() {
    const flags = await this.service.listFeatureFlags();
    return flags.reduce((acc, f) => {
      acc[f.key] = f.isEnabled;
      return acc;
    }, {} as Record<string, boolean>);
  }
}
