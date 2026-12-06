import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { OrganizationsModule } from './organizations/organizations.module';
import { BusinessesModule } from './businesses/businesses.module';
import { VenuesModule } from './venues/venues.module';
import { FacilitiesModule } from './facilities/facilities.module';
import { AvailabilityModule } from './availability/availability.module';
import { BookingsModule } from './bookings/bookings.module';
import { PaymentsModule } from './payments/payments.module';
import { NotificationsModule } from './notifications/notifications.module';
import { CommunicationModule } from './communication/communication.module';
import { CitiesModule } from './cities/cities.module';
import { CategoriesModule } from './categories/categories.module';
import { ActivitiesModule } from './activities/activities.module';
import { DiscoveryModule } from './discovery/discovery.module';
import { MediaModule } from './media/media.module';
import { FinanceModule } from './finance/finance.module';
import { AdminModule } from './admin/admin.module';
import { RedisModule } from './redis/redis.module';
import { QueueModule } from './queues/queue.module';
import { WebhooksModule } from './webhooks/webhooks.module';
import { ObservabilityModule } from './observability/observability.module';
import { PromotionsModule } from './promotions/promotions.module';
import { MembershipsModule } from './memberships/memberships.module';
import { LoyaltyModule } from './loyalty/loyalty.module';
import { ChatModule } from './chat/chat.module';
import { SearchIntelligenceModule } from './search-intelligence/search-intelligence.module';
import { SupportModule } from './support/support.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { ReviewsModule } from './reviews/reviews.module';
import { WalletModule } from './wallet/wallet.module';
import { CustomerModule } from './customer/customer.module';
import { ConnectorsModule } from './connectors/connectors.module';
import { MetricsMiddleware } from './observability/metrics.middleware';
import { HealthController } from './health/health.controller';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware';

import { validate } from './common/config/env.validation';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate,
    }),
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        {
          ttl: config.get('THROTTLE_TTL', 60000),
          limit: config.get('THROTTLE_LIMIT', 100),
        },
      ],
    }),
    EventEmitterModule.forRoot(),
    PrismaModule,
    AuthModule,
    UsersModule,
    OrganizationsModule,
    BusinessesModule,
    VenuesModule,
    FacilitiesModule,
    AvailabilityModule,
    BookingsModule,
    PaymentsModule,
    NotificationsModule,
    CommunicationModule,
    CitiesModule,
    CategoriesModule,
    ActivitiesModule,
    DiscoveryModule,
    MediaModule,
    FinanceModule,
    AdminModule,
    RedisModule,
    QueueModule,
    WebhooksModule,
    ObservabilityModule,
    PromotionsModule,
    MembershipsModule,
    LoyaltyModule,
    ChatModule,
    SearchIntelligenceModule,
    SupportModule,
    AnalyticsModule,
    ReviewsModule,
    WalletModule,
    CustomerModule,
    ConnectorsModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestIdMiddleware, MetricsMiddleware).forRoutes('*');
  }
}
