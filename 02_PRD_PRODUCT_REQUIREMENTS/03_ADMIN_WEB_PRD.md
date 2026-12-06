# PlayHub Admin Enterprise Web Console PRD

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Enterprise Admin Web Console PRD |
| **Purpose** | Product specification for the React 19 + TypeScript + Vite responsive administration SPA (`apps/admin`) |
| **Owner** | Platform Operations Lead |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Approved |
| **Related Docs** | [Master Platform PRD](00_MASTER_PLATFORM_PRD.md), [Admin Web UI Specs](../03_UI_UX_DESIGN/04_ADMIN_WEB_UI_SPECIFICATIONS.md) |
| **Scope** | `apps/admin/` |
| **References** | `backend/src/admin/`, `backend/src/connectors/`, `apps/admin/src/pages/` |

---

## Functional Scope
1. **Platform Command & Observability**: Admin auth guard (`isPlatformAdmin` / `PLAYHUB_SUPER_ADMIN`), Overview KPIs, 30-day revenue trend visualization, database/Redis health, BullMQ queue retry & Webhook DLQ monitor.
2. **Marketplace Moderation**: User search & suspension/ban controls, Partner KYC approval queue, Venue status approval + batch geocoding, Sports taxonomy creation, Customer review moderation recomputing venue ratings.
3. **Bookings & Financial Governance**: Global booking overrides, payment tracking & direct partial/full refund triggers, dispute resolution (`FULL_REFUND`, `REJECT`), partner settlement generation, payout completion/failure handling, commission rules CRUD.
4. **Growth & Governance**: Promo coupons, memberships & manual loyalty point adjustments, customer support queue, targeted notifications broadcast, centralized 10-category Connector Registry management with live connectivity tests, RBAC permissions explorer, redacted Audit Logs, Feature Flags, and System Settings.
