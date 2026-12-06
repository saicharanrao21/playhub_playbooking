# PlayHub Shared Backend Platform PRD

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Shared Backend Platform PRD |
| **Purpose** | Requirements for the unified NestJS + Prisma + PostgreSQL + Redis/BullMQ backend platform |
| **Owner** | Principal Backend Architect |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Approved |
| **Related Docs** | [Backend TRD](../05_TRD_TECHNICAL_SPECIFICATIONS/01_BACKEND_TRD.md), [REST Endpoints Inventory](../06_API_CONTRACTS/01_REST_ENDPOINTS_INVENTORY.md) |
| **Scope** | `backend/` |
| **References** | `backend/src/app.module.ts`, `backend/prisma/schema.prisma` |

---

## Core Guarantees
1. **Multi-Tenant Security & Strict RBAC**: Global `JwtStrategy` validates live DB account status (`ACTIVE`), session revocation (`isActive`, `expiresAt`), `isPlatformAdmin`, and active role permissions; `OrganizationGuard` isolates partner operations to active memberships; `ChatService.validateMatchAccess` prevents horizontal IDOR; `AuditInterceptor` recursively redacts sensitive fields.
2. **Database Integrity & Concurrency**: Non-overlapping `Booking` GIST exclusion constraint excluding cancelled/rejected/no-show states; Serializable booking creation, payout initiation, wallet debit/credit, and webhook capture transactions.
3. **Financial Precision**: Payment refunds scale INR amounts cleanly to minor units (`* 100`) and support partial refunds; settlements account for `PAYMENT`, `REFUND`, and `ADJUSTMENT` ledger events; memberships require verified `CAPTURED` payments when priced > 0.
4. **Graceful Degradation & Resiliency**: Optional Redis fallback (`SCAN` instead of `KEYS`), synchronous webhook/report execution fallback when BullMQ is offline, and explicit `ConnectorNotConfiguredException` errors when third-party credentials are absent.
