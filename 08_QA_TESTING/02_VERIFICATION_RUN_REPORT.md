# PlayHub Verification & Acceptance Run Report

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Restructure & Final Release Verification Report |
| **Purpose** | Records exact observed command outputs, test counts, security audits, staging verification, emulator testing, load-test telemetry, and release artifacts |
| **Owner** | QA & Release Engineering Lead |
| **Version** | 3.0.0 |
| **Last Updated** | 2026-12-06 |
| **Status** | Final Verified (Pre-Release Candidate) |
| **Related Docs** | [QA Strategy & Test Plans](01_QA_STRATEGY_AND_TEST_PLANS.md), [Security & RBAC Matrix](../09_SECURITY_COMPLIANCE/01_SECURITY_AND_RBAC_MATRIX.md), [Implementation Tracker](../00_PROJECT_CONTROL/IMPLEMENTATION_TRACKER.md) |
| **Scope** | Full Monorepo (`backend/`, `apps/customer/`, `apps/partner/`, `apps/admin/`, `packages/*`, `load-tests/`) |
| **References** | [verify-all.ps1](../tools/scripts/verify-all.ps1), [verify.yml](../.github/workflows/verify.yml) |

---

## 1. Automated Verification Summary

| Component | Command Executed | Observed Result | Notes |
| :--- | :--- | :--- | :--- |
| Shared Packages (`packages/*`) | `dart analyze packages/shared_design_tokens packages/shared_ui packages/shared_models packages/shared_api_contracts packages/shared_validation packages/shared_utilities` | Exit `0` — `No issues found!` | Verified cleanly at `150ccb9` |
| Backend Prisma Schema | `npx prisma validate` & `npx prisma migrate status` | Exit `0` — `18 migrations found in prisma/migrations`, `Database schema is up to date!` | Verified against `localhost:5432/playhub`; staging DB untouched |
| Backend TypeScript Build | `npm run build` (`nest build`) | Exit `0` | Verified inside final [verify-all.ps1](../tools/scripts/verify-all.ps1) run (`150ccb9`) |
| Backend Jest Suite | `npx jest --forceExit` | Exit `0` — `37 passed, 37 total` suites; `138 passed, 138 total` tests (`0` failed, `0` skipped, `144.087 s`) | Covers Prisma `P2034`/`23P01`/`P2028` conflict filters, CORS wildcards, Partner/Admin RBAC guards, Availability/Pricing, Booking concurrency, Health readiness |
| Backend Live Local API E2E | Node journey runner (`127.0.0.1:3099`) | Exit `0` — `ALL_BACKEND_JOURNEYS_PASSED` | Verified 3 logins (`200`), RBAC (`Customer->403`, `Partner->403`, `SuperAdmin->200`), discovery, availability, coupons, booking, Mock pay verify, QR pass, reschedule, partner isolation/staff/finance (`0 passwordHash` leaks), 10 connectors, health, and feature flags |
| Admin Unit Tests | `npm test` (`vitest run` in `apps/admin`) | Exit `0` — `1 passed (1)` file, `2 passed (2)` tests (`admin.test.tsx`) | Verified inside [verify-all.ps1](../tools/scripts/verify-all.ps1) |
| Admin Production Build | `npm run build` (`tsc -b && vite build` in `apps/admin`) | Exit `0` — `2025 modules transformed` (`25.75s`) | Outputs `dist/index.html` (`506` bytes), `dist/assets/index-BEYMDmH1.js` (`758,806` bytes) |
| Admin Playwright E2E + Live Staging UI | `npm run test:e2e` (`apps/admin/e2e/admin.spec.ts`) & headless Chromium staging smoke | Exit `0` — `2 passed (7.6s)`; staging UI `PAGE_ERRORS: []`, `FAILED_STAGING_CALLS: []` | All `11` Admin endpoints returned `200 OK` against Render staging (`overview?preset=LAST_30_DAYS`, `dashboard/stats`, `finance/overview`, `connectors`, `partners`, `users`, `feature-flags`, `bookings`, `system/health`, `auth/login`, `auth/me`) |
| Customer App Analysis & Tests | `flutter pub get; flutter analyze; flutter test` (`apps/customer`) | Exit `0` — `No issues found! (ran in 231.5s)`; `2 passed` (`customer_app_test.dart`) | Verified inside [verify-all.ps1](../tools/scripts/verify-all.ps1) |
| Partner App Analysis & Tests | `flutter pub get; flutter analyze; flutter test` (`apps/partner`) | Exit `0` — `No issues found! (ran in 11.4s)`; `2 passed` (`partner_app_test.dart`) | Verified inside [verify-all.ps1](../tools/scripts/verify-all.ps1) |
| Monorepo Verification Runner | `powershell -NoProfile -ExecutionPolicy Bypass -File tools/scripts/verify-all.ps1` | Exit `0` — `ALL MONOREPO CHECKS PASSED CLEANLY!` (`18m33s`) | Full backend, Admin, Customer & Partner APK + Web release builds |
| Documentation Links | Recursive markdown relative-link check (`README.md` + `00_*..10_*`) | Exit `0` — `CHECKED_MD_FILES: 33`, `BROKEN_LINKS: 0` | All relative documentation links resolve cleanly |

---

## 2. Production & Release Build Artifacts (`150ccb9`)

| App | Package / Workspace Identity | Build Output Path | Exact Observed Size |
| :--- | :--- | :--- | :--- |
| PlayHub Customer (Android Release APK) | `com.playhub.customer` (`apps/customer`) | `apps/customer/build/app/outputs/flutter-apk/app-release.apk` | `57,737,925` bytes (`55.1MB`) |
| PlayHub Customer (Web Release JS) | `playhub_customer` (`apps/customer`) | `apps/customer/build/web/main.dart.js` | `3,393,447` bytes |
| PlayHub Partner (Android Release APK) | `com.playhub.partner` (`apps/partner`) | `apps/partner/build/app/outputs/flutter-apk/app-release.apk` | `69,639,916` bytes (`66.4MB`) |
| PlayHub Partner (Web Release JS) | `playhub_partner` (`apps/partner`) | `apps/partner/build/web/main.dart.js` | `3,121,130` bytes |
| PlayHub Admin Console (Static SPA) | `@playhub/admin-console` (`apps/admin`) | `apps/admin/dist/index.html` + `apps/admin/dist/assets/index-BEYMDmH1.js` | `506` bytes HTML / `758,806` bytes JS |

---

## 3. Security Remediation Summary

- **`backend/` Production Audit (`npm audit --omit=dev --no-workspaces --json`)**: **`0` Critical, `0` High, `5` Moderate** (down from `24` advisories: `2` Critical, `14` High, `8` Moderate). `npm ci --ignore-scripts --dry-run` in `backend/` succeeded (`up to date in 7s`).
- **`apps/admin/` Production Audit (`npm audit --omit=dev --json`)**: **`0` vulnerabilities** (`info: 0, low: 0, moderate: 0, high: 0, critical: 0`).
- **Accepted Residual Risk (`5` Moderate)**: `@nestjs/core`, `@nestjs/platform-express`, `@nestjs/platform-socket.io`, `@nestjs/swagger`, and `@nestjs/websockets` share upstream `GHSA-36xv-jgw5-4q75`, which requires a SemVer-major NestJS upgrade outside NestJS v10. Compensating controls and upgrade tracking are documented in [Security & RBAC Matrix](../09_SECURITY_COMPLIANCE/01_SECURITY_AND_RBAC_MATRIX.md).

---

## 4. Git, CI & Render Staging Verification

- **GitHub Actions CI (`PlayHub Enterprise Verification CI`)**: Run `47635707773` on `master` (`150ccb9`) completed with **`success`** (`2m33s`).
- **Render Staging Deployment (`https://playhub-backend-staging.onrender.com`)**: GitHub Deployment `8324106915` for `150ccb9` reported `state: "success"` at `2026-12-06T09:57:37Z`. (Render Dashboard interactive runtime stdout logs require Render UI login; container health and behavior were verified directly via live HTTP checks.)
- **Live Staging Endpoint & RBAC Verification**:
  - `GET /health`: `200` (`status=ok`, `service=playhub-backend`); `GET /health/readiness`: `200` (`database=connected`, `redis=connected`, `queues=7`).
  - `POST /auth/login`: `200` for Customer, Partner, and SuperAdmin.
  - Admin RBAC: `Customer -> /admin/dashboard/stats` (`403`), `Partner -> /admin/dashboard/stats` (`403`), `SuperAdmin -> /admin/dashboard/stats` (`200`: `totalUsers: 4, totalVenues: 1, activeBookings: 1, pendingBusinesses: 0, pendingKYC: 0`), `partners` (`200`, `partnersHasPwdHash: false`), `connectors` (`200`, `10`), `system/health` (`200`), `feature-flags` (`200`).
  - Customer Staging Journey (`200`): `/discovery/venues` (`1`), `/venues/:id` (`1` facility), `/facilities/:id/availability` (`17` slots), `/wallet`, `/coupons`, `/bookings/me`.
  - Partner Tenant Isolation & Ops (`200` / `403`): `Customer -> /organizations/:id/*` (`403`), `Partner -> /organizations/my` (`200`), `members` (`200`, `membersHasPwdHash: false`), `finance`, `bookings`.

---

## 5. Android Emulator UI & API Verification (Hardware Limitation Noted)

- **Device Availability**: **Zero physical Android handsets** were attached over `adb` during this cycle. Verification ran on the local Android `Pixel_9` (`x86_64`) emulator (`emulator-5554`) connected directly to Render staging; physical OEM hardware testing remains pending until an actual handset is attached.
- **PlayHub Customer APK (`com.playhub.customer`)**: Verified on `emulator-5554` (`bc26a10`; Dart/Flutter source unchanged in subsequent backend-only commit `150ccb9`, APK rebuilt cleanly in `verify-all.ps1`):
  - Onboarding (`Explore First`), Guest Discovery, sanitized auth error toast (`Invalid credentials`), Customer sign-in, Home tab (`Upcoming Match`, `Featured Arenas`), `+ ₹500` wallet top-up, Availability dynamic pricing slots, Wallet checkout (`Booking Confirmed!`), signed HMAC Gate QR pass (`playhub.booking.v1:...`), and Booking Cancel dialog.
- **PlayHub Partner APK (`com.playhub.partner`)**: Verified on `emulator-5554` (`0e0bdea`; Dart/Flutter source unchanged in `150ccb9`, APK rebuilt cleanly in `verify-all.ps1`):
  - Partner sign-in, Ops Dashboard (`Skyline Sports Hub`), Booking Queue (live `CANCELLED` status sync), camera permission + Scan QR tab, Venues -> Venue Config -> Courts (`Main Football Turf`), Finance Ledger (`PAYMENT` transaction rows), Analytics (`30-Day Gross Revenue`), Staff & RBAC, Venue Coupons, and Partner Disputes (`Zero Open Disputes`).

---

## 6. Local Load & Concurrency Benchmark Results (`127.0.0.1:3098`)

All load tests ran exclusively against a dedicated single-node local Node.js backend (`dist/main.js`, `THROTTLE_LIMIT=100000`, `grafana/k6:latest` + ephemeral `redis:7-alpine` on `127.0.0.1:6381` + local PostgreSQL `localhost:5432/playhub`)—**never against Render staging or production**. Synthetic local test rows (`6,108` `evt_load_*` webhooks and `8` test bookings) were removed after benchmarking.

| Scenario | Profile / Concurrency | Requests | Failures / HTTP Errors | Observed Latency | Threshold Status & Engineering Finding |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `load-tests/profiles/smoke.js` | `5 VUs`, `15.5s` | `134` (`8.64 req/s`) | `0.00%` (`0/134`) | `avg=62.03ms`, `p(95)=170.82ms` | **Passed** (`Exit 0`) |
| `load-tests/scenarios/01_discovery_load.js` | Up to `200 VUs`, `2m03.3s` | `8,292` (`67.25 req/s`) | `0.00%` (`0/8,292`) | `avg=69.15ms`, `p(95)=217.3ms`, `p(99)=400.3ms` | **Passed** (`Exit 0`; `p95<300ms` & `p99<800ms` met at `200 VUs`) |
| `load-tests/scenarios/02_availability_load.js` | Up to `150 VUs`, `2m00.5s` | `2,685` (`22.28 req/s`) | `0.00%` (`0/2,685`) | `avg=2.43s`, `p(95)=4.79s`, `p(99)=5.1s` | **Latency SLA Exceeded** (`Exit 99`; improved ~2.5x from `avg=5.99s`/`p95=12.28s` by preloading pricing rules once per request; needs Redis availability cache for `<300ms` p95 at 150 VUs) |
| `load-tests/runner.js --profile=concurrency` | `20` simultaneous VUs on slot 0 | `20` | `0` errors (`1` `201`, `19` `409`) | `avg=883ms` | **Concurrency Consistency Verified**: zero double bookings |
| `load-tests/scenarios/03_booking_contention_load.js` | Up to `50 VUs`, `40.4s` on slot 1 | `1,083` (`26.84 req/s`) | `0.18%` (`2` Docker `dial: i/o timeout`; `1` `201`, `1,079` `409`) | `avg=425.87ms`, `p(95)=888.67ms`, `p(99)=1.18s` | **Correctness Passed / Latency Exceeded** (`Exit 99` on latency SLA; DB post-check confirmed strictly `1` active booking per contended slot out of `1,103` total attempts) |
| `load-tests/scenarios/04_webhook_ingestion_load.js` | Up to `100 VUs`, `1m10s` (HMAC-SHA256) | `5,932` (`84.72 req/s`) | `0.00%` (`0/5,932` `200 OK`) | `avg=475.31ms`, `p(95)=986.89ms`, `p(99)=1.15s` | **Reliability Passed / Latency Exceeded** (`Exit 99` on `<200ms` ACK SLA because synchronous webhook persistence + in-process BullMQ worker share 1 Node/DB pool) |

- **Process Telemetry**: The single backend process (`PID 35028`) remained healthy (`SERVER_ALIVE_AT_END: true`) across all ~18k load requests, with RSS moving from `187.0 MB` -> `290.0 MB` (`304,128,000` bytes) and `181.98s` total CPU.
- **Production Scaling Assessment**: Single-node benchmarks validate correctness (zero overselling under `Serializable` isolation + PostgreSQL GiST exclusion constraint `no_overlapping_bookings` mapped to HTTP `409`) and `200 VU` discovery SLA (`p95=217.3ms`). **They do NOT substantiate 1 million registered user readiness** without horizontal backend auto-scaling, Redis read-through caching for `/availability`, PgBouncer/DB read replicas, and dedicated asynchronous BullMQ webhook workers.
