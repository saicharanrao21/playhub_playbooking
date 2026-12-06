# PlayHub Partner Mobile Application PRD

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Partner Workspace PRD |
| **Purpose** | Functional specification for the independent `com.playhub.partner` operator application |
| **Owner** | Partner Product Lead |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Approved |
| **Related Docs** | [Master Platform PRD](00_MASTER_PLATFORM_PRD.md), [Partner UI Specs](../03_UI_UX_DESIGN/03_PARTNER_UI_SPECIFICATIONS.md) |
| **Scope** | `apps/partner/` |
| **References** | `backend/src/organizations/`, `backend/src/bookings/`, `backend/src/finance/` |

---

## Functional Scope
1. **Partner Onboarding & Multi-Org Context**: Partner registration, PAN/GST/Bank KYC onboarding wizard (`/organizations/onboard`), Multi-organization switcher sending `x-organization-id`.
2. **Operations Command Center**: KPI dashboard (`Available Payout`, `Gross Volume`, `Commission`, `Paid Out`, `Total Bookings`) with KYC status awareness.
3. **Venue & Court Catalog Management**: Create businesses (`/organizations/:orgId/businesses`), add venues (`/venues`), sync 7-day operating hours (`/operating-hours`), add sport-categorized courts/turfs (`/facilities`), configure hourly/peak pricing rules, and create maintenance availability blocks.
4. **Booking Lifecycle & Gate Check-In**: Queue management (`Accept`, `Reject`, `Complete`, `Mark No-Show`), live camera QR scanner (`mobile_scanner`) + manual token fallback calling `POST /organizations/:orgId/bookings/check-in`.
5. **Finance, Ledger & Growth**: Double-entry ledger visibility (`/finance/ledger`), Serializable payout withdrawal requests (`/finance/payouts`), venue promo coupons (`/coupons`), Staff RBAC invites/role updates/removals (`/members`), analytics (`/analytics/overview`), disputes (`/disputes`), and org settings (`/settings`).
