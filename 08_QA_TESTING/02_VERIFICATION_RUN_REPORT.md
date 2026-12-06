# PlayHub Verification & Acceptance Run Report

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Restructure Verification & Acceptance Run Report |
| **Purpose** | Records exact observed command results, test counts, build artifacts, staging telemetry, security audits, and remaining external rollout items |
| **Owner** | QA & Release Engineering Lead |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-06 |
| **Status** | Final Verified |
| **Related Docs** | [QA Strategy & Test Plans](01_QA_STRATEGY_AND_TEST_PLANS.md), [Implementation Tracker](../00_PROJECT_CONTROL/IMPLEMENTATION_TRACKER.md) |
| **Scope** | Full Monorepo (`backend/`, `apps/customer/`, `apps/partner/`, `apps/admin/`, `packages/*`) |
| **References** | [verify-all.ps1](../tools/scripts/verify-all.ps1), [verify.yml](../.github/workflows/verify.yml) |

---

## 1. Automated Verification Summary

| Component | Command Executed | Observed Result | Notes |
| :--- | :--- | :--- | :--- |
| Shared Packages (`packages/*`) | `dart analyze packages/shared_design_tokens packages/shared_ui packages/shared_models packages/shared_api_contracts packages/shared_validation packages/shared_utilities` | Exit `0` — `No issues found!` | Verified after root `pubspec.yaml` cleanup and legacy monolith retirement |
| Backend Prisma Schema | `npx prisma validate` | Exit `0` — `The schema at prisma\schema.prisma is valid` | Additive migrations preserved (`18 migrations found`, `No pending migrations to apply`) |
| Backend DB Seed (Local PG `localhost:5432`) | `npx ts-node prisma/seed.ts` | Exit `0` — `Seed enterprise foundation completed successfully` | Verified strictly against local PostgreSQL; staging DB left untouched |
| Backend TypeScript Build | `npm run build` (`nest build`) | Exit `0` | Verified inside final `verify-all.ps1` pass |
| Backend Jest Suite | `npx jest --forceExit` | Exit `0` — `35 passed, 35 total` suites; `126 passed, 126 total` tests (`0` failed, `0` skipped, `67.276 s`) | Includes `/health/readiness` offline-Redis regression spec in [health.controller.spec.ts](../backend/src/health/health.controller.spec.ts) |
| Backend Live Local API E2E | Node journey runner (`127.0.0.1:3099`) | Exit `0` — `ALL_BACKEND_JOURNEYS_PASSED` | Verified 3 logins (`200`), RBAC (`Customer->403`, `Partner->403`, `SuperAdmin->200`), discovery, availability, coupons, booking, Mock pay verify, QR pass, reschedule, partner isolation/staff/finance (`0 passwordHash` leaks), 10 connectors, health, and feature flags |
| Admin Unit Tests | `npm test` (`vitest run` in `apps/admin`) | Exit `0` — `1 passed (1)` file, `2 passed (2)` tests | Includes `@playhub/api-contracts` integration |
| Admin Production Build | `npm run build` (`tsc -b && vite build` in `apps/admin`) | Exit `0` — `2025 modules transformed` (`dist/index.html` `0.51 kB`, CSS `28.77 kB`, JS `758.40 kB`) | Recharts + Lucide SPA chunked cleanly |
| Admin Playwright E2E | `npx playwright test` (`apps/admin/e2e/admin.spec.ts`) | Exit `0` — `2 passed (7.2s)` | Chromium headless verified login guard and overview/connectors/users/flags views |
| Customer Static Analysis & Tests | `flutter pub get; flutter analyze; flutter test` (`apps/customer`) | Exit `0` — `No issues found! (46.1s)`; `2 passed` (`customer_app_test.dart`) | Verified after legacy root retirement (`lib/`, `test/`, etc.) |
| Partner Static Analysis & Tests | `flutter pub get; flutter analyze; flutter test` (`apps/partner`) | Exit `0` — `No issues found! (12.3s)`; `2 passed` (`partner_app_test.dart`) | Verified after fixing `use_build_context_synchronously` lints and legacy root retirement |
| Monorepo Verification Runner | `powershell -ExecutionPolicy Bypass -File tools/scripts/verify-all.ps1 -SkipFlutterBuilds` | Exit `0` — `ALL MONOREPO CHECKS PASSED CLEANLY!` (`5m1s`) | Executed on the final clean tree after retiring legacy files |
| Documentation Links | PowerShell relative-link checker across `README.md` + `00_*..12_*` | Exit `0` — `BROKEN_LINKS=0` | Covers every document listed in [00_MASTER_INDEX.md](../00_PROJECT_CONTROL/00_MASTER_INDEX.md) |

---

## 2. Production & Release Build Artifacts

| App | Package / Workspace Identity | Build Output Path | Exact Observed Size |
| :--- | :--- | :--- | :--- |
| PlayHub Customer (Android Release APK) | `com.playhub.customer` (`apps/customer`) | `apps/customer/build/app/outputs/flutter-apk/app-release.apk` | `57,738,133` bytes (`55.1MB`) |
| PlayHub Customer (Web Release JS) | `playhub_customer` (`apps/customer`) | `apps/customer/build/web/main.dart.js` | `3,394,102` bytes |
| PlayHub Partner (Android Release APK) | `com.playhub.partner` (`apps/partner`) | `apps/partner/build/app/outputs/flutter-apk/app-release.apk` | `69,640,124` bytes (`66.4MB`) |
| PlayHub Partner (Web Release JS) | `playhub_partner` (`apps/partner`) | `apps/partner/build/web/main.dart.js` | `3,121,396` bytes |
| PlayHub Admin Console (Static SPA) | `@playhub/admin-console` (`apps/admin`) | `apps/admin/dist/index.html` (`+ dist/assets/*`) | `506` bytes HTML / `758.40 kB` JS bundle |

---

## 3. Staging Read-Only Verification & Security Audits

- **Render Staging API (`https://playhub-backend-staging.onrender.com/api/v1`)**:
  - `GET /health/readiness`: `200` (`status=ready`, `database=connected`, `redis=connected`)
  - `GET /discovery/venues`: `200` (`count=1`)
  - `POST /auth/login` (Customer, Partner, SuperAdmin): `200`, `200`, `200`
  - RBAC isolation probes: `Customer -> /admin/dashboard/stats` returned `403`, `Customer -> /auth/me` returned `200`, `Partner -> /organizations/my` returned `200` (`1` org), `Partner -> /admin/dashboard/stats` returned `403`.
  - **Known External Deployment Gap**: `SuperAdmin -> /admin/dashboard/stats` returned `403` on Render staging because the live staging container still runs pre-restructure commit `ea8c1dc` (before the live `isPlatformAdmin` lookup in `JwtStrategy` and `PlatformAdminGuard` update were deployed). Local verification on the new build confirmed `200` for SuperAdmin.
- **Dependency Security Audits (`npm audit --omit=dev --json`)**:
  - `apps/admin`: `0` vulnerabilities (`info: 0, low: 0, moderate: 0, high: 0, critical: 0`).
  - `backend/`: `24` advisories (`moderate: 8, high: 14, critical: 2`) in upstream NestJS/BullMQ/SDK transitive dependencies; left untouched intentionally to preserve NestJS 10 ABI compatibility pending a dedicated major dependency upgrade cycle.
- **Unverified / Environment-Scoped Items**:
  - Android release APKs compiled cleanly via SDK 36 Gradle R8, and interactive mobile screens were verified statically and via widget tests; on-device APK UI smoke execution on physical Android hardware/emulator was not re-run in this session.
  - K6 load scripts (`load-tests/`) were syntax-checked/updated (`facilityId`), not executed at load against staging per read-only staging policy.
