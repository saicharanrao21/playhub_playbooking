# Enterprise QA Strategy & Verification Test Plans

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Quality Assurance Strategy & Test Plans |
| **Purpose** | Defines verification suites, gates, and pass criteria across NestJS Backend, Customer Mobile, Partner Mobile, Admin Web SPA, and Load Scenarios |
| **Owner** | Head of QA & Release Engineering |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Active |
| **Related Docs** | [Feature Traceability Matrix](../02_PRD_PRODUCT_REQUIREMENTS/FEATURE_TRACEABILITY_MATRIX.md) |
| **Scope** | All 4 Runtime Applications & 6 Shared Packages |
| **References** | `backend/src/**/*.spec.ts`, `apps/*/test/`, `apps/admin/e2e/` |

---

## Verification Pyramid & Acceptance Gates
1. **Backend Unit, Security & Concurrency Suite (`backend/`)**:
   - Command: `npx prisma validate && npm run build && npx jest --forceExit`
   - Scope: 35 Jest suites (126 tests) covering Auth session reuse revocation, Concurrency/overlap booking protection, Minor-unit refunds, Health/readiness Redis fallback, RBAC guards, Deep recursive audit sanitization, Wallet ledger, Review rating aggregation, Webhook idempotency, Reports PDF generation, and 10-category Connector checks.
2. **PlayHub Customer Flutter Verification (`apps/customer/`)**:
   - Command: `flutter pub get && flutter analyze && flutter test && flutter build apk --release && flutter build web --release`
   - Scope: Zero static analysis errors, widget separation verification (`LoginScreen` without Partner/Admin navigation), validator & model coverage, Android SDK 36 APK + Web bundle compilation.
3. **PlayHub Partner Flutter Verification (`apps/partner/`)**:
   - Command: `flutter analyze && flutter test && flutter build apk --release && flutter build web --release`
   - Scope: Operator workspace isolation check, PAN/IFSC validator checks, finance summary model assertions, Android APK + Web release build.
4. **PlayHub Admin Enterprise Dashboard Verification (`apps/admin/`)**:
   - Commands: `npm test && npm run build` + Playwright E2E (`npx playwright test`)
   - Scope: Vitest React Testing Library assertions + TypeScript compilation (`tsc -b`) + Chromium E2E navigation/API rendering verification.
5. **Load Contention Suite (`load-tests/`)**:
   - Scenarios targeting `GET /discovery/venues`, `GET /facilities/:id/availability`, `POST /bookings` contention, and `POST /webhooks/:provider`.
