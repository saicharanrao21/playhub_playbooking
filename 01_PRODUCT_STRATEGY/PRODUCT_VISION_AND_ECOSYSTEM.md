# Product Vision & 3-App Ecosystem Strategy

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Product Vision & Ecosystem Strategy |
| **Purpose** | Defines the strategic vision for scaling PlayHub from regional pilot to 1M+ registered players and thousands of partner facilities |
| **Owner** | Chief Product Officer |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Approved |
| **Related Docs** | [Monetization & Revenue Model](MONETIZATION_AND_REVENUE_MODEL.md), [Master Platform PRD](../02_PRD_PRODUCT_REQUIREMENTS/00_MASTER_PLATFORM_PRD.md) |
| **Scope** | PlayHub Consumer, Partner Operations, Enterprise Admin |
| **References** | Market positioning & multi-sided marketplace metrics |

---

## Strategic Pillars

1. **Frictionless Athlete Discovery & Instant Slot Lock (`apps/customer`)**
   - Eliminate phone-call friction with real-time PostgreSQL GIST-enforced slot availability.
   - Support multi-sport urban complexes (Football turfs, Badminton, Pickleball, Cricket nets, Padel, Swimming).
   - Drive retention via rotating QR gate passes, PlayHub Wallet instant checkouts, loyalty points, referrals, Pro memberships, and live Socket.io match coordination.

2. **Operational Command for Facility Owners (`apps/partner`)**
   - Empower owners, venue managers, and gate staff with role-scoped tools (`PARTNER_OWNER` / `BUSINESS_OWNER`, `PARTNER_MANAGER` / `VENUE_MANAGER`, `PARTNER_STAFF`).
   - Support multi-business and multi-venue organizations, dynamic peak pricing rules, maintenance slot blocking, instant camera QR gate check-ins, and transparent double-entry settlement ledgers.

3. **Governance, Risk & Scale Engine (`apps/admin`)**
   - Centralize KYC compliance verification (PAN/GST/bank), dispute arbitration with partial/full minor-unit refunds, commission configuration, connector switching, feature flag rollouts, and DLQ telemetry.
