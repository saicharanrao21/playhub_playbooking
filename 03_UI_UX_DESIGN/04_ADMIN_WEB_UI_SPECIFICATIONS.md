# Admin Enterprise Web Dashboard UI/UX Specifications

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Admin Web UI Specifications |
| **Purpose** | Desktop-first responsive web patterns, table density rules, and safety confirmations for `apps/admin` |
| **Owner** | Enterprise Platform Designer |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Approved |
| **Related Docs** | [Enterprise Design System](01_ENTERPRISE_DESIGN_SYSTEM.md), [Admin Web PRD](../02_PRD_PRODUCT_REQUIREMENTS/03_ADMIN_WEB_PRD.md) |
| **Scope** | `apps/admin/src/` |
| **References** | `apps/admin/src/layout/AdminLayout.tsx` |

---

## Desktop & Tablet Layout Architecture
- **Persistent Executive Sidebar (`w-72`)**: Organized into Command Center, Marketplace & Supply, Booking & Finance Ops, Growth & Support, and Governance & Platform. Collapses cleanly into an accessible drawer on mobile viewports (`lg:hidden`).
- **Safety & Audit Clarity**: Destructive or financial state mutations (User Suspend, Partner Reject, Payment Refund, Payout Complete, Feature Flag Delete) surface clear status badges (`StatusBadge`) and immediate feedback toasts (`SuccessToast` / `ErrorBanner`).
- **Telemetry Visualizations**: Powered by `Recharts` with responsive containers and accessible contrast across dark and light modes.
