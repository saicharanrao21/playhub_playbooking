# PlayHub REST API Endpoints Inventory

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub REST API Endpoints Inventory |
| **Purpose** | Authoritative route catalog grouped by Auth, Discovery/Customer, Partner Multi-Tenant, Admin Enterprise, and Webhooks |
| **Owner** | API Governance Lead |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Approved |
| **Related Docs** | [WebSocket & Webhook Specs](02_WEBSOCKET_AND_WEBHOOK_SPECS.md), [OpenAPI Spec](openapi.yaml) |
| **Scope** | Prefix `/api/v1` |
| **References** | `backend/src/**/*controller.ts`, `packages/shared_api_contracts/` |

---

## 1. Authentication & Sessions (`/api/v1/auth`)
- `POST /auth/register` — Register player/partner user (`RegisterDto`)
- `POST /auth/login` — Authenticate credentials (enforces `AccountStatus === ACTIVE`)
- `POST /auth/refresh` — Rotate refresh & access JWTs atomically with reuse revocation
- `POST /auth/logout` — Revoke current session (`JwtAuthGuard`)
- `GET /auth/me` & `PATCH /auth/me` — Fetch & update profile
- `POST /auth/change-password` — Update password & revoke peer sessions
- `GET /auth/sessions` & `DELETE /auth/sessions/:sessionId` — List & revoke sessions
- `POST /auth/otp/request`, `POST /auth/otp/verify`, `POST /auth/password/forgot`, `POST /auth/password/reset`

## 2. Public & Customer Direct Endpoints
- `GET /cities`, `GET /categories`, `GET /activities`, `GET /discovery/venues`, `GET /discovery/venues/nearby`, `GET /discovery/geocode/reverse`
- `GET /search`, `GET /search/suggestions`, `GET /recommendations`, `GET /platform/flags`, `GET /coupons/available`
- `GET /venues/:id`, `GET /venues/:id/availability`, `GET /facilities/:facilityId/availability`
- `GET /venues/:venueId/reviews` & `POST /venues/:venueId/reviews`
- `POST /bookings`, `GET /bookings/me`, `GET /bookings/:id`, `PATCH /bookings/:id/cancel`, `PATCH /bookings/:id/reschedule`, `GET /bookings/:id/qr-pass`
- `POST /payments/order`, `POST /payments/verify`, `GET /payments/me`
- `GET /wallet`, `POST /wallet/topup`, `GET /loyalty/*`, `GET /memberships/*`, `GET /notifications/me*`, `GET/POST /support/*`

## 3. Partner Multi-Tenant Endpoints (`/api/v1/organizations/:organizationId`)
- `GET /organizations/my`, `POST /organizations/onboard`, `GET /organizations/dashboard/stats`
- `GET/POST/PATCH/DELETE /organizations/:orgId/members*`, `GET/PATCH /organizations/:orgId/settings`
- `GET/POST/PATCH /organizations/:orgId/businesses*`, `/venues*`, `/venues/:id/operating-hours`, `/venues/:id/facilities*`
- `POST /organizations/:orgId/facilities/:id/pricing-rules`, `/blocks`, `GET /organizations/:orgId/availability/:facilityId`
- `GET /organizations/:orgId/bookings/all`, `POST .../:id/accept|reject|complete|no-show`, `POST .../bookings/check-in`
- `GET /organizations/:orgId/finance/summary|ledger|payouts|settlements`, `POST .../payouts`

## 4. Platform Admin Endpoints (`/api/v1/admin`, `PlatformAdminGuard`)
- `GET /admin/dashboard/stats`, `GET /admin/system/health`, `GET /admin/queues/health`, `POST /admin/queues/:name/retry-failed`, `GET /admin/webhooks/dlq`
- `GET/PATCH /admin/users*`, `GET/POST /admin/partners*`, `GET/PATCH /admin/venues*`, `GET/POST /admin/venues/batch-geocode`
- `GET/PATCH /admin/bookings*`, `GET /admin/payments`, `POST /admin/payments/:id/refund`
- `GET/POST/PATCH /admin/finance/*`, `GET/POST/PATCH /admin/coupons*`, `GET /admin/memberships`, `GET/POST /admin/loyalty*`
- `GET/PATCH /admin/reviews*`, `GET/POST /admin/notifications*`, `GET /admin/roles`, `GET /admin/permissions`, `GET /admin/audit-logs`
- `GET/POST/DELETE /admin/feature-flags*`, `GET/PUT /admin/settings*`, `GET/PUT/POST /admin/connectors*`
