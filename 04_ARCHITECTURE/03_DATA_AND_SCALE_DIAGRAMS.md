# Data Architecture, Connectors & Deployment Topologies

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Data Model, Scale & Deployment Diagrams |
| **Purpose** | ER data topology, Redis/fallback flows, Connector architecture, Audit/Dispute flows, and Staging/Production infrastructure topologies |
| **Owner** | Infrastructure & Data Architect |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Approved |
| **Related Docs** | [System Architecture Overview](01_SYSTEM_OVERVIEW.md), [Monorepo & Security Flows](02_MONOREPO_AND_SECURITY_FLOWS.md) |
| **Scope** | Database, Caching, Connectors, Cloud Infrastructure |
| **References** | `backend/prisma/schema.prisma`, `render.yaml`, `backend/src/connectors/` |

---

## 7. Core Relational Domain ER Diagram (Diagram 7)

```mermaid
erDiagram
    USER ||--o{ MEMBERSHIP : "holds"
    ORGANIZATION ||--o{ MEMBERSHIP : "has"
    ORGANIZATION ||--o{ BUSINESS : "owns"
    BUSINESS ||--o{ VENUE : "operates"
    VENUE ||--o{ FACILITY : "contains"
    VENUE ||--o{ REVIEW : "receives"
    USER ||--o{ BOOKING : "books"
    FACILITY ||--o{ BOOKING : "reserved_for"
    BOOKING ||--o{ PAYMENT : "settled_by"
    BOOKING ||--o| DISPUTE : "escalated_to"
    ORGANIZATION ||--o{ FINANCIAL_TRANSACTION : "accounts"
    USER ||--o| WALLET : "owns"
    WALLET ||--o{ WALLET_TRANSACTION : "records"
```

## 8. Redis Caching & Graceful No-Redis Fallback (Diagram 8)

```mermaid
flowchart TD
    REQ["Service Request (Availability / Venue Discovery / Webhook / Report)"]
    R_CHECK{"Redis Client Connected?"}
    CACHE_HIT["Return Cached JSON / Enqueue BullMQ Job"]
    SYNC_FALLBACK["Execute Directly Against PostgreSQL & StorageProvider"]
    SCAN_INV["Invalidate Pattern Safely via Non-Blocking SCAN"]

    REQ --> R_CHECK
    R_CHECK -->|Yes| CACHE_HIT
    R_CHECK -->|No / Degraded| SYNC_FALLBACK
    CACHE_HIT --> SCAN_INV
```

## 9. Centralized Connector Resolution Flow (Diagram 9)

```mermaid
flowchart LR
    CALLER["Domain Service (Payments / Email / Storage / Geocoding)"]
    REG["ConnectorRegistryService (reads DB ConnectorConfig)"]
    ENV{"Required Env Secrets Present?"}
    PROD{"NODE_ENV == production & Provider == MOCK?"}
    EXEC["Invoke Active Provider Adapter"]
    ERR["Throw ConnectorNotConfiguredException / ForbiddenException"]

    CALLER --> REG --> ENV
    ENV -->|No| ERR
    ENV -->|Yes| PROD
    PROD -->|Blocked| ERR
    PROD -->|Allowed| EXEC
```

## 10. Render Staging Deployment Topology (Diagram 10)

```mermaid
flowchart TB
    GH["GitHub Origin Master"]
    API_SVC["Render Web Service: playhub-backend-staging (Docker)"]
    PG_SVC["Render Managed PostgreSQL 16 (playhub-staging-db)"]
    VK_SVC["Render Managed Valkey 8 (playhub-staging-redis)"]
    MOB["Customer & Partner APKs / Admin SPA"]

    GH -->|Auto Blueprint Deploy| API_SVC
    API_SVC -->|prisma migrate deploy + nest| PG_SVC
    API_SVC -->|BullMQ + ioredis| VK_SVC
    MOB -->|HTTPS + 60s Cold-Start Timeout| API_SVC
```

## 11. Production Enterprise Cloud Scale Architecture (Diagram 11)

```mermaid
flowchart TB
    CDN["Global CDN + WAF (Admin SPA + Static Assets)"]
    LB["HTTPS Load Balancer / API Gateway"]
    subgraph K8S["Auto-Scaling Backend Pods + Workers"]
        API1["NestJS Stateless API Pod 1..N"]
        WRK["BullMQ Dedicated Worker Pods"]
    end
    PG_PRI["PostgreSQL Primary + Read Replicas"]
    REDIS_CL["Managed Redis Cluster (Multi-AZ)"]
    S3_OBJ["AWS S3 / Cloudflare R2 Private & Public Buckets"]

    CDN --> LB --> API1
    API1 --> REDIS_CL
    API1 --> PG_PRI
    WRK --> REDIS_CL
    WRK --> PG_PRI
    WRK --> S3_OBJ
```

## 12. Dispute, Refund & Ledger Reversal State Flow (Diagram 12)

```mermaid
flowchart LR
    OPEN["Dispute OPEN (Customer Ticket)"]
    REV["Admin Arbitrates Dispute"]
    FULL["FULL_REFUND / PARTIAL_REFUND"]
    GOOD["GOODWILL_CREDIT (Loyalty Points)"]
    REJ["REJECT Dispute"]
    PGW["PaymentsService.initiateRefund (*100 minor units)"]
    LED["FinanceService.recordRefund (Reverse PARTNER_PAYABLE)"]

    OPEN --> REV
    REV --> FULL --> PGW --> LED
    REV --> GOOD
    REV --> REJ
```
