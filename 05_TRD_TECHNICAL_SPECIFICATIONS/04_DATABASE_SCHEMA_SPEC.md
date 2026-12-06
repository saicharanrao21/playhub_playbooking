# Database Schema & Migration Specification

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub PostgreSQL Schema & Migrations Specification |
| **Purpose** | Documents the relational data model, GIST temporal exclusions, additive migrations, and seed integrity |
| **Owner** | Data Architect |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Approved |
| **Related Docs** | [Data & Scale Diagrams](../04_ARCHITECTURE/03_DATA_AND_SCALE_DIAGRAMS.md) |
| **Scope** | `backend/prisma/schema.prisma`, `backend/prisma/migrations/` |
| **References** | `20261205180000_add_payment_providers`, `20261205180500_enterprise_restructure_foundation` |

---

## Key Schema Foundations
- **Booking Conflict Exclusion (`no_overlapping_bookings`)**: PostgreSQL GIST constraint on `(facilityId WITH =, tstzrange(startTime, endTime) WITH &&)` excluding `status IN ('CANCELLED', 'REJECTED', 'NO_SHOW')`.
- **New Enterprise Models Added Safely via Non-Destructive Migrations**:
  - `VerificationToken` (`verification_tokens`): SHA-256 hashed OTP & password reset verification with attempt limits and expiry.
  - `Review` (`reviews`): Unique `(userId, venueId)` customer venue ratings with moderation status (`PUBLISHED`, `FLAGGED`, `HIDDEN`) updating `Venue.averageRating` and `Venue.reviewCount`.
  - `Wallet` & `WalletTransaction` (`wallets`, `wallet_transactions`): Serializable customer credit ledger with unique idempotency keys.
  - `FeatureFlag`, `PlatformSetting`, `ConnectorConfig`: Persistent governance tables without storing raw third-party API secrets.
