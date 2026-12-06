# Feature Traceability Matrix

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Feature Traceability Matrix |
| **Purpose** | Maps every business capability from PRD through Frontend Screen, Backend Endpoint, Service/Persistence, and Test Verification |
| **Owner** | QA & Architecture Lead |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Active |
| **Related Docs** | [Master Platform PRD](00_MASTER_PLATFORM_PRD.md), [QA Strategy & Test Plans](../08_QA_TESTING/01_QA_STRATEGY_AND_TEST_PLANS.md) |
| **Scope** | All 3 Applications + Backend |
| **References** | `backend/src/`, `apps/customer/`, `apps/partner/`, `apps/admin/` |

---

| Domain Capability | App / Role | UI Entry Point | Backend Route | Backend Service / DB Model | Verified By |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Authentication & Sessions | Customer / Partner / Admin | `LoginScreen`, `SecuritySessionsScreen`, `AdminLoginPage` | `POST /auth/login`, `GET /auth/sessions`, `POST /auth/otp/request` | `AuthService`, `JwtStrategy`, `User`, `Session`, `VerificationToken` | `auth.service.spec.ts` |
| Venue Search & Map | Customer | `CustomerHomeScreen`, `ExploreSearchScreen`, `MapDiscoveryScreen` | `GET /search`, `GET /discovery/venues/nearby`, `GET /venues/:id` | `SearchIntelligenceModule`, `VenuesService`, `Venue` | `search-intelligence.service.spec.ts`, `venues.service.spec.ts` |
| Slot Lock, Reschedule & Coupons | Customer | `SlotAvailabilityScreen`, `CheckoutScreen`, `BookingDetailScreen` | `GET /facilities/:id/availability`, `POST /bookings`, `PATCH /bookings/:id/reschedule`, `GET /coupons/available` | `CustomerService`, `BookingsService`, `CouponsService`, `Booking` (`no_overlapping_bookings`) | `bookings.concurrency.spec.ts`, `customer_app_test.dart`, Live E2E |
| Partner Settlements, Payouts & Analytics | Partner / Admin | `PartnerFinanceScreen`, `PartnerAnalyticsScreen`, `SettlementsPayoutsPage` | `GET /organizations/:orgId/finance/*`, `POST /admin/finance/settlements` | `FinanceService`, `PayoutService`, `SettlementService`, `FinancialTransaction`, `Settlement` | `finance.service.spec.ts`, `enterprise-security-finance.spec.ts`, `partner_app_test.dart` |
| Payments & Minor-Unit Refunds | Customer / Partner / Admin | `CheckoutScreen`, `PaymentsPage`, `DisputesPage` | `POST /payments/order`, `POST /payments/verify`, `POST /admin/payments/:id/refund` | `PaymentsService`, `DisputesService`, `Payment` | `enterprise-security-finance.spec.ts` |
| PlayHub Wallet & Reviews | Customer / Admin | `WalletScreen`, `VenueReviewsScreen`, `ReviewsModerationPage` | `GET/POST /wallet*`, `GET/POST /venues/:id/reviews`, `PATCH /admin/reviews/:id/moderate` | `WalletService`, `ReviewsService`, `Wallet`, `Review` | `enterprise-security-finance.spec.ts` |
| Match Chat & Court Arrival | Customer | `MatchChatScreen` | Socket `/chat`, `GET/POST /matches/:id/chat/*` | `ChatGateway`, `ChatService`, `MatchConversation` | `chat.service.spec.ts`, `enterprise-security-finance.spec.ts` |
| Partner KYC & Ops | Partner / Admin | `PartnerOnboardingWizardScreen`, `PartnerVenuesScreen`, `PartnersKycPage` | `POST /organizations/onboard`, `GET/POST /organizations/:orgId/*`, `POST /admin/partners/:id/review` | `OrganizationsService`, `AdminService`, `Organization`, `Business` | `admin.service.spec.ts`, `partner_app_test.dart` |
| QR Ticket & Gate Scan | Customer / Partner | `QrTicketScreen`, `PartnerQrCheckInScreen` | `GET /bookings/:id/qr-pass`, `POST /organizations/:orgId/bookings/check-in` | `QrService`, `BookingsService`, `CheckIn` | `qr.service.spec.ts` |
| Connector Registry | Admin | `ConnectorsPage` | `GET/PUT/POST /admin/connectors*` | `ConnectorRegistryService`, `ConnectorConfig` | `enterprise-security-finance.spec.ts`, `admin.spec.ts` |
