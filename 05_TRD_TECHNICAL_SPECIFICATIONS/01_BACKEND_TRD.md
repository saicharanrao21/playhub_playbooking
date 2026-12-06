# Backend Technical Reference Design (TRD)

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Backend Platform TRD |
| **Purpose** | Implementation architecture, module boundaries, concurrency locks, and security middleware for `backend/` |
| **Owner** | Lead Backend Engineer |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Approved |
| **Related Docs** | [Mobile Apps TRD](02_MOBILE_APPS_TRD.md), [Admin Web TRD](03_ADMIN_WEB_TRD.md), [Database Schema Spec](04_DATABASE_SCHEMA_SPEC.md) |
| **Scope** | `backend/src/` |
| **References** | `backend/src/main.ts`, `backend/src/app.module.ts` |

---

## Key Engineering Specifications
- **Framework**: NestJS 10 with `ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true })`, global `ApiExceptionFilter`, global `ThrottlerGuard`, and deep recursive `AuditInterceptor`.
- **Database Access**: Prisma Client v5.22.0 with `Serializable` transaction isolation for `BookingsService.create`, `PayoutService.requestPayout`, `WalletService.debitWallet`, and `PaymentsService.initiateRefund`.
- **Direct Customer Module**: `CustomerModule` resolves `organizationId` internally from the requested facility/booking so mobile customers never pass partner tenant headers.
- **Enterprise Admin & Connectors**: `AdminEnterpriseController` + `ConnectorsController` enforce `PlatformAdminGuard` verified live from PostgreSQL (`isPlatformAdmin` / `platformRole` / active session check).
