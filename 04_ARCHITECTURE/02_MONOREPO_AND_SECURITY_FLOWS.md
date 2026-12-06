# Critical Booking, Security & Settlement Flows

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Security, Concurrency & Settlement Flows |
| **Purpose** | Documents runtime execution flows for Auth/RBAC, Booking Creation, Payment Webhooks, QR Gate Check-In, and Partner Payouts |
| **Owner** | Lead Backend Architect |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Approved |
| **Related Docs** | [System Architecture Overview](01_SYSTEM_OVERVIEW.md), [Data & Scale Diagrams](03_DATA_AND_SCALE_DIAGRAMS.md) |
| **Scope** | Auth, Bookings, Payments, Webhooks, QR Check-In |
| **References** | `backend/src/bookings/bookings.service.ts`, `backend/src/webhooks/webhooks.service.ts` |

---

## 3. Authentication & Live RBAC Validation Flow (Diagram 3)

```mermaid
sequenceDiagram
    participant App as Client App
    participant Guard as JwtAuthGuard / JwtStrategy
    participant DB as PostgreSQL (User / Session / Membership)
    participant Org as OrganizationGuard / PermissionsGuard

    App->>Guard: Request with Bearer JWT
    Guard->>DB: Query User.status, Session.isActive, Memberships & Roles
    alt User suspended or session revoked
        Guard-->>App: 401/403 Unauthorized / Forbidden
    else Active Session
        Guard->>Org: Attach userId, roles, permissions, isPlatformAdmin
        alt Platform Admin Route
            Org->>Org: PlatformAdminGuard checks isPlatformAdmin / PLAYHUB_* roles
        else Partner Route
            Org->>DB: Verify User Membership in x-organization-id
            Org->>Org: PermissionsGuard verifies required action:resource
        end
        Org-->>App: Authorized Execution
    end
```

## 4. Concurrency-Safe Booking & Server Checkout Flow (Diagram 4)

```mermaid
sequenceDiagram
    participant Player as Customer App
    participant API as CustomerController / CustomerService
    participant Core as BookingsService + AvailabilityService
    participant PG as PostgreSQL (Serializable Tx)

    Player->>API: POST /bookings (facilityId, startTime, endTime, coupon, points, useWallet)
    API->>Core: BookingsService.create(orgId, userId, facilityId, dto, idempKey)
    Core->>PG: BEGIN SERIALIZABLE
    Core->>PG: Check idempotencyKey + overlap + venue operating hours
    Core->>PG: INSERT Booking (GIST exclusion blocks overlaps)
    PG-->>Core: Booking PENDING created
    Core-->>API: Base booking + server price
    API->>PG: Validate & apply Coupon + Membership Discount + Loyalty Redeem + Wallet Debit
    alt Paid via Wallet or Total == 0
        API->>PG: Create CAPTURED Payment + Ledger Entries + Booking CONFIRMED
    else External Gateway Checkout
        Player->>API: POST /payments/order -> Verify / Webhook settles Booking
    end
```

## 5. Idempotent Webhook Capture & Loyalty/Ledger Settlement (Diagram 5)

```mermaid
sequenceDiagram
    participant GW as Payment Gateway (Razorpay / Stripe)
    participant WH as WebhooksController / WebhooksService
    participant DB as PostgreSQL
    participant FIN as FinanceService + LoyaltyService

    GW->>WH: POST /webhooks/:provider (RawBody + Signature + EventId)
    WH->>WH: Verify HMAC Signature via PaymentProviderFactory
    WH->>DB: INSERT PaymentWebhookEvent (unique provider + providerEventId)
    alt Duplicate Event (P2002)
        WH-->>GW: 200 OK (ignored duplicate)
    else New Event
        WH->>DB: Atomic Tx update Payment CAPTURED + Booking CONFIRMED
        WH->>FIN: Record Double-Entry Ledger (PLATFORM_ESCROW / PARTNER_PAYABLE / REVENUE)
        WH->>FIN: Award Loyalty Points + Qualify Referral
        WH-->>GW: 200 OK
    end
```

## 6. Rotating QR Gate Pass & Partner Check-In Flow (Diagram 6)

```mermaid
sequenceDiagram
    participant Customer as Customer App
    participant Partner as Partner App Scanner
    participant API as BookingsController / QrService

    Customer->>API: GET /bookings/:id/qr-pass
    API-->>Customer: HMAC-signed time-bounded QR Token
    Customer-->>Partner: Present QR code at court entrance
    Partner->>API: POST /organizations/:orgId/bookings/check-in (qrToken)
    API->>API: Verify HMAC signature + expiry + org ownership + CONFIRMED state
    API-->>Partner: Booking CHECKED_IN confirmed
```
