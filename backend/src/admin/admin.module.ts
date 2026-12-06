import { Module } from '@nestjs/common';
import { AdminService } from './admin.service';
import { AdminController } from './admin.controller';
import { AdminEnterpriseService } from './admin-enterprise.service';
import {
  AdminEnterpriseController,
  PlatformConfigController,
} from './admin-enterprise.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { AuditService } from '../common/services/audit.service';
import { OrganizationsModule } from '../organizations/organizations.module';
import { VenuesModule } from '../venues/venues.module';
import { PaymentsModule } from '../payments/payments.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    PrismaModule,
    OrganizationsModule,
    VenuesModule,
    PaymentsModule,
    NotificationsModule,
  ],
  controllers: [
    AdminController,
    AdminEnterpriseController,
    PlatformConfigController,
  ],
  providers: [AdminService, AdminEnterpriseService, AuditService],
  exports: [AdminService, AdminEnterpriseService],
})
export class AdminModule {}
