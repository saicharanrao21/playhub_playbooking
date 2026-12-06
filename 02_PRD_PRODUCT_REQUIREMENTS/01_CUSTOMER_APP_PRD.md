# PlayHub Customer Mobile Application PRD

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Customer App PRD |
| **Purpose** | Complete functional and non-functional specification for the independent `com.playhub.customer` mobile application |
| **Owner** | Consumer Product Lead |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Approved |
| **Related Docs** | [Master Platform PRD](00_MASTER_PLATFORM_PRD.md), [Customer UI Specs](../03_UI_UX_DESIGN/02_CUSTOMER_UI_SPECIFICATIONS.md) |
| **Scope** | `apps/customer/` |
| **References** | `backend/src/customer/`, `backend/src/reviews/`, `backend/src/wallet/` |

---

## Functional Scope
1. **Onboarding & Authentication**: Splash session restore (`/auth/me`), Onboarding carousel, Email/Password login & registration, OTP request/verify (`/auth/otp/*`), Forgot/Reset password (`/auth/password/*`).
2. **Spatial Venue Discovery**: Home feed, Category chips, City selector with GPS reverse geocoding (`/discovery/geocode/reverse`), Debounced smart search (`/search`), OpenStreetMap interactive venue map (`flutter_map`).
3. **Venue, Facility & Slot Engine**: Detailed venue inspection (`/venues/:id`), amenities, verified customer ratings & review submission (`/venues/:id/reviews`), 14-day live slot picker (`/facilities/:facilityId/availability`).
4. **Server-Authoritative Checkout**: Apply coupons (`/promotions/coupons/validate`), redeem PlayHub loyalty points, apply PlayHub Pro membership discount, toggle PlayHub Wallet (`useWallet`) or gateway checkout (`/payments/order` + `/payments/verify`).
5. **Bookings & Gate Pass**: Categorized Bookings (`Upcoming`, `Completed`, `Cancelled`), Booking detail view, Cancellation & Reschedule flows, HMAC-signed rotating QR pass (`/bookings/:id/qr-pass`).
6. **Live Squad Engagement & Finance**: Real-time Socket.io Match Chat (`/chat` namespace) + Court Arrival alert (`/matches/:matchId/chat/court-arrival`), PlayHub Wallet & Top-up (`/wallet`), Loyalty ledger & Referrals (`/loyalty/*`), Memberships (`/memberships/*`), Support tickets & Disputes (`/support/*`), Security & Session Revocation (`/auth/sessions`).
