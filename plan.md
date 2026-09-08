# PlayHub Enterprise Platform Architecture Reference

> [!NOTE]
> **Status**: Production Release Candidate (RC)
> **Authoritative Architecture**: Full Stack (Flutter Cross-Platform + NestJS Micro-Monolith + PostgreSQL 15 + Redis 7 + BullMQ)

## 1. System Overview
PlayHub is a multi-tenant, enterprise sports venue discovery, court booking, dynamic pricing, real-time match social chat, partner workspace, and admin operations platform.

## 2. Technology Stack

### Backend Stack
- **Framework**: NestJS (TypeScript Node.js 20 LTS)
- **Database & ORM**: PostgreSQL 15 + Prisma ORM (16 non-destructive, strictly ordered migrations)
- **Caching & Locks**: Redis 7 (`CacheService`, `LockService`, distributed rate limiting)
- **Background Job Processing**: BullMQ queues (`notifications`, `finance`, `reconciliation`, `settlement`, `webhooks`, `media`, `reports`)
- **Real-Time Gateway**: Socket.IO WebSockets (`ChatGateway` /chat namespace with JWT handshake)
- **Object Storage & CDN**: AWS S3 & Cloudflare R2 direct presigned upload/download pipeline
- **Payments & Webhooks**: Razorpay & Stripe with rawBody HMAC-SHA256 signature verification & deduplication
- **Observability**: OpenTelemetry W3C tracecontext, Prometheus `/metrics`, StructuredLogger JSON

### Frontend Stack
- **Framework**: Flutter 3.x (Android, iOS, Web/PWA)
- **State Management**: Riverpod (`StateNotifierProvider`, `FutureProvider`)
- **Navigation & Deep Linking**: GoRouter with safe route parameter null-handling
- **Mapping**: `flutter_map` OpenStreetMap with Canvas/WebGL rendering & HTML5/GPS location fallbacks

## 3. Core Architectural Principles
1. **Multi-Tenant Isolation**: Server-enforced `OrganizationGuard` and `PlatformAdminGuard` verify user membership and prevent IDOR cross-tenant access.
2. **Double-Entry Financial Accounting**: All payments, commission splits, payout settlements, and refund reversals generate balanced ledger entries (`Sum(Debits) == Sum(Credits)`).
3. **Concurrency & Double-Booking Prevention**: Booking reservations execute in PostgreSQL `Serializable` transaction isolation, guaranteeing zero overselling and 100% data consistency.
4. **Server-Authoritative Pricing & Refunds**: All price calculations and refund thresholds are computed server-side. Client-supplied amounts are never trusted.
