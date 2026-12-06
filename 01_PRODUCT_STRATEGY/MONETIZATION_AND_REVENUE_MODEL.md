# Monetization & Unit Economics Model

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Monetization & Revenue Model |
| **Purpose** | Documents marketplace take-rates, partner settlement ledger flows, memberships, wallet float, and unit economics |
| **Owner** | VP Finance & Product |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Approved |
| **Related Docs** | [Product Vision & Ecosystem](PRODUCT_VISION_AND_ECOSYSTEM.md), [Database Schema Spec](../05_TRD_TECHNICAL_SPECIFICATIONS/04_DATABASE_SCHEMA_SPEC.md) |
| **Scope** | Platform Revenue, Partner Payouts, Discounts & Wallet |
| **References** | `backend/src/finance/finance.service.ts`, `backend/prisma/schema.prisma` |

---

## Revenue Streams & Ledger Flows

1. **Marketplace Commission (Primary)**
   - Configurable global default (12%) via `CommissionConfig` or per-organization custom agreements.
   - Double-entry ledger records captured funds atomically (`PLATFORM_ESCROW`, `PLATFORM_REVENUE`, `PARTNER_PAYABLE`).
2. **PlayHub Pro Customer Memberships**
   - Monthly/annual subscription plans (`PLAYHUB_PRO_MONTHLY`) granting automatic booking discounts (e.g., 10%) and priority access after verified payment capture.
3. **Promotional Co-Funded Campaigns**
   - Platform-funded (`organizationId = null`) and partner-funded coupons (`organizationId != null`), plus referral incentives funded by loyalty budgets.
4. **Wallet Credits & Instant Refunds**
   - PlayHub Wallet (`wallets` / `wallet_transactions`) enables one-tap checkout and instant cancellation refunds without external gateway settlement delays.
