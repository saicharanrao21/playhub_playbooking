# PlayHub Master Platform PRD

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Master Platform Product Requirements Document |
| **Purpose** | Defines core product objectives, user personas, platform capabilities, SLOs, and acceptance criteria across all PlayHub apps |
| **Owner** | Chief Product Officer |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Approved |
| **Related Docs** | [Customer App PRD](01_CUSTOMER_APP_PRD.md), [Partner App PRD](02_PARTNER_APP_PRD.md), [Admin Web PRD](03_ADMIN_WEB_PRD.md), [Backend Platform PRD](04_BACKEND_PLATFORM_PRD.md) |
| **Scope** | Customer Mobile (`com.playhub.customer`), Partner Mobile (`com.playhub.partner`), Admin Web (`apps/admin`), Backend (`backend/`) |
| **References** | `backend/prisma/schema.prisma`, `packages/shared_api_contracts/` |

---

## 1. Platform Objectives
PlayHub provides a unified multi-tenant sports facility booking and venue operations marketplace designed to scale from city launches to 1,000,000+ registered athletes:
- **Zero Double-Booking Concurrency**: Enforce strict temporal exclusivity using PostgreSQL `EXCLUDE USING gist` constraints combined with Serializable transaction isolation.
- **Clear Role Separation**: Customers, venue partners, and platform administrators operate dedicated applications (`apps/customer`, `apps/partner`, `apps/admin`) with tailormade UX and strict RBAC isolation.
- **Server-Authoritative Commerce**: All court base pricing, peak rules, promo coupons, loyalty redemptions, membership discounts, refunds, and commissions are calculated and verified exclusively on the backend.
- **Pluggable External Connectors**: Gateways, messaging channels, storage providers, maps, and KYC providers operate behind validated contracts without hardcoded fake success paths.

## 2. Core Actors
- **Customer (`CUSTOMER`)**: Discovers venues, checks live court availability, books slots, pays via Wallet/UPI/Card, receives rotating QR passes, chats with teammates, and earns loyalty rewards.
- **Partner (`PARTNER_OWNER`, `PARTNER_MANAGER`, `PARTNER_STAFF`; aliases `BUSINESS_OWNER`, `VENUE_MANAGER`)**: Onboards organizations with KYC, manages multi-venue facilities, configures dynamic pricing/blocks, scans player QR tickets, manages staff roles, and tracks ledger payouts.
- **Platform Admin (`PLAYHUB_SUPER_ADMIN`, `PLAYHUB_ADMIN`, `PLAYHUB_OPERATIONS`, `PLAYHUB_SUPPORT`, `PLAYHUB_FINANCE`, `PLAYHUB_RISK`, `PLAYHUB_MARKETING`)**: Governs KYC onboarding, moderates venues/reviews, arbitrates disputes and minor-unit refunds, settles partner payouts, configures connectors, and monitors infrastructure health.
