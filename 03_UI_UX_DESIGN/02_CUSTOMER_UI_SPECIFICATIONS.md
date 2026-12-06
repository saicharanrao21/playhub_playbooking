# Customer Application UI/UX Specifications

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Customer Mobile UI Specifications |
| **Purpose** | Screen architecture, navigation hierarchy, responsive breakpoints, and UX state rules for `apps/customer` |
| **Owner** | Consumer Design Lead |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Approved |
| **Related Docs** | [Enterprise Design System](01_ENTERPRISE_DESIGN_SYSTEM.md), [Customer App PRD](../02_PRD_PRODUCT_REQUIREMENTS/01_CUSTOMER_APP_PRD.md) |
| **Scope** | `apps/customer/lib/features/` |
| **References** | `customer_router.dart` |

---

## Navigation & State Standards
- **5 Primary Destinations**: `Home` (`/home`), `Explore` (`/explore`), `Bookings` (`/bookings`), `Wallet` (`/wallet`), `Profile` (`/profile`) switching between bottom `NavigationBar` (< 820px) and left `NavigationRail` (>= 820px).
- **Mandatory Async States**: Every screen implements `PlayHubLoadingState`, `PlayHubErrorState` with explicit Retry CTA, and `PlayHubEmptyState` with actionable next step.
- **Checkout Clarity**: Itemized Subtotal, Promo Discount, Loyalty Deduction, Wallet Balance sufficiency switch, and Total Payable displayed prior to submitting `POST /bookings`.
