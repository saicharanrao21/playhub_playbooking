# Partner Application UI/UX Specifications

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Partner Operator UI Specifications |
| **Purpose** | Screen architecture and high-throughput operator UX guidelines for `apps/partner` |
| **Owner** | Partner Experience Lead |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Approved |
| **Related Docs** | [Enterprise Design System](01_ENTERPRISE_DESIGN_SYSTEM.md), [Partner App PRD](../02_PRD_PRODUCT_REQUIREMENTS/02_PARTNER_APP_PRD.md) |
| **Scope** | `apps/partner/lib/features/` |
| **References** | `partner_router.dart` |

---

## Operator Ergonomics
- **Workspace Identity**: Distinct Indigo/Emerald contrast (`PlayHubTheme.partnerDark()`) so dual-role staff immediately distinguish Partner Console from Consumer PlayHub.
- **Context Persistence**: Active Organization ID displayed in top bar with quick switcher (`/orgs`), automatically persisted in `PlayHubTokenStore` (`playhub_partner`) and sent via `x-organization-id`.
- **Gate Efficiency**: Dedicated Scan QR tab (`/checkin`) opens camera scanner + 1-tap manual token verification immediately.
