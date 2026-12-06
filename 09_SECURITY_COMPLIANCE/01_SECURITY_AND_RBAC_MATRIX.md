# Enterprise Security Threat Model & RBAC Matrix

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Security Architecture & RBAC Matrix |
| **Purpose** | Documents JWT verification, organization isolation, IDOR mitigation, audit redaction, and financial security controls |
| **Owner** | Chief Information Security Officer |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-06 |
| **Status** | Approved |
| **Related Docs** | [Monorepo & Security Flows](../04_ARCHITECTURE/02_MONOREPO_AND_SECURITY_FLOWS.md) |
| **Scope** | Full Platform Security Controls |
| **References** | `backend/src/auth/strategies/jwt.strategy.ts`, `permissions.guard.ts`, `audit.interceptor.ts`, `backend/package.json` |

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

---

## Production Dependency Vulnerability Remediation & Accepted Risks

As of **2026-12-06**, `npm audit --omit=dev` across both the root workspace and standalone `backend/package-lock.json` dropped from **24 advisories (2 Critical, 14 High, 8 Moderate)** to **5 Moderate advisories (0 Critical, 0 High)**:

| Severity | Initial Count | Post-Remediation | Remediation Applied |
| :--- | :---: | :---: | :--- |
| **Critical** | 2 | **0** | Pinned `proxy-addr@^2.0.8` via `overrides`; upgraded `bcrypt` from `^5.1.1` to `^6.0.0` (eliminating `@mapbox/node-pre-gyp` -> `tar@6.2.1`) |
| **High** | 14 | **0** | Upgraded `socket.io@^4.8.4` and added targeted npm `overrides` for `body-parser@^1.20.9`, `multer@^2.5.0`, `axios@^1.22.0`, `follow-redirects@^1.16.3`, `js-yaml@^4.3.2`, `lodash@^4.18.1`, `engine.io@^6.6.13`, `socket.io-adapter@^2.5.9`, `ws@^8.23.1` |
| **Moderate** | 8 | **5** | Resolved `qs@^6.17.1`, `file-type@^21.3.2`, and `rimraf`/`glob` (via `bcrypt@^6.0.0`); remaining 5 are coupled to `@nestjs/*` v10 |

### Documented Accepted Risks (5 Moderate Advisories)
- **Packages**: `@nestjs/core` (`<=11.1.17`), `@nestjs/platform-express`, `@nestjs/platform-socket.io`, `@nestjs/swagger` (`<=8.1.1`), `@nestjs/websockets` (cascading from `@nestjs/core`).
- **Root Advisory**: `GHSA-36xv-jgw5-4q75` against `@nestjs/core` (`Improperly Neutralizes Special Elements in Output Used by a Downstream Component ('Injection')`), requiring a SemVer-major NestJS upgrade outside the NestJS v10 series.
- **Compensating Controls**: Strict global `ValidationPipe` (`whitelist: true`, `transform: true`, `forbidNonWhitelisted: true`), Helmet security headers with environment-gated production CSP, 1 MB JSON/URL-encoded body parser limits, Swagger disabled in `NODE_ENV=production`, `JwtStrategy` + `OrganizationGuard` / `PermissionsGuard` / `PlatformAdminGuard` authorization checks, and recursive `AuditInterceptor` redaction. Scheduled for a dedicated NestJS major upgrade milestone.
