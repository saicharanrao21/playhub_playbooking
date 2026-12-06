# Enterprise Security Threat Model & RBAC Matrix

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Security Architecture & RBAC Matrix |
| **Purpose** | Documents JWT verification, organization isolation, IDOR mitigation, audit redaction, and financial security controls |
| **Owner** | Chief Information Security Officer |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Approved |
| **Related Docs** | [Monorepo & Security Flows](../04_ARCHITECTURE/02_MONOREPO_AND_SECURITY_FLOWS.md) |
| **Scope** | Full Platform Security Controls |
| **References** | `backend/src/auth/strategies/jwt.strategy.ts`, `permissions.guard.ts`, `audit.interceptor.ts` |

---

## Implemented Security Controls
- **Live Session & Account Status Check (`JwtStrategy`)**: Every JWT access token validates live `User.status === ACTIVE` and active non-expired `Session` row in PostgreSQL. Suspended accounts and logged-out tokens are rejected immediately.
- **Role-Based Access Control Matrix**:
  - `CUSTOMER`: Accesses own bookings, wallet, loyalty, reviews, match rooms, and support tickets. Blocked from `/organizations/:orgId/*` and `/admin/*`.
  - `PARTNER_OWNER` (alias `BUSINESS_OWNER`) / `PARTNER_MANAGER` (alias `VENUE_MANAGER`) / `PARTNER_STAFF`: Accesses only organizations linked in `Membership` verified by `OrganizationGuard`, further gated by `PermissionsGuard` (`manage:staff`, `update:organization`, `read:booking`, `checkin:booking`).
  - `PLATFORM_ADMIN` / `PLAYHUB_SUPER_ADMIN`: Verified by `PlatformAdminGuard` exclusively on `/admin/*`.
- **Deep Recursive Audit Redaction**: `AuditInterceptor._sanitize` traverses nested arrays/objects with circular-reference protection to redact `passwordHash`, tokens, secrets, `panNumber`, `accountNumber`, and signatures before storing `AuditLog` payloads.
- **Horizontal IDOR Prevention**: `ChatService.validateMatchAccess` strictly limits chat room access and arrival broadcasts to valid booking owners, organization staff, or platform admins.
- **Secret Hygiene**: Connector credentials remain strictly in environment variables (`ConfigService`), never persisted inside PostgreSQL `ConnectorConfig` rows.
