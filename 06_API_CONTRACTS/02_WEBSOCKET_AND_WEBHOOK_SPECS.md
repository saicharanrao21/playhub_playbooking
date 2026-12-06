# WebSocket & Webhook Contracts

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub WebSocket & Webhook Specifications |
| **Purpose** | Real-time Socket.io chat events and idempotent payment webhook contracts |
| **Owner** | Distributed Systems Architect |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Approved |
| **Related Docs** | [REST Endpoints Inventory](01_REST_ENDPOINTS_INVENTORY.md) |
| **Scope** | `backend/src/chat/`, `backend/src/webhooks/` |
| **References** | `chat.gateway.ts`, `webhooks.controller.ts` |

---

## 1. Socket.IO Match Chat (`/chat` namespace)
- **Authentication**: JWT Bearer token provided via `handshake.auth.token` or `Authorization` header.
- **Authorization**: Every `joinMatchRoom`, `sendMessage`, and `courtArrival` event checks `ChatService.validateMatchAccess(userId, matchId)` verifying active booking ownership, active organization membership, or platform admin role.
- **Events**:
  - Client -> Server: `joinMatchRoom({ matchId })`, `sendMessage({ matchId, body, clientMessageId })`
  - Server -> Room: `newMessage(ChatMessage)`, `userArrived(ArrivalPayload)`

## 2. Payment Provider Webhooks (`/webhooks/:provider` & `/payments/webhooks/:provider`)
- **Providers**: `razorpay`, `stripe` (signature headers `x-razorpay-signature` and `stripe-signature` verified against raw request body).
- **Idempotency**: Deterministic event key uses `x-razorpay-event-id` header -> `payload.id` -> `payload.event_id` persisted in PostgreSQL unique index `(provider, providerEventId)`.
- **Downstream Execution**: Updates `Payment` -> `CAPTURED`, `Booking` -> `CONFIRMED`, records `FinanceService.recordPayment` ledger entries, awards Loyalty points, and qualifies Referral rewards.
