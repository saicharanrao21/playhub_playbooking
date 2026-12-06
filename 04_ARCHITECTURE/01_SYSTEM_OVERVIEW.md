# PlayHub System Architecture Overview

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub System Architecture Overview |
| **Purpose** | High-level system architecture, independent client boundaries, and monorepo workspace topology |
| **Owner** | Principal Software Architect |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Approved |
| **Related Docs** | [Monorepo & Security Flows](02_MONOREPO_AND_SECURITY_FLOWS.md), [Data & Scale Diagrams](03_DATA_AND_SCALE_DIAGRAMS.md) |
| **Scope** | PlayHub Full Platform |
| **References** | `backend/src/app.module.ts`, `render.yaml`, `pubspec.yaml`, `package.json` |

---

## 1. Platform Component Topology (Diagram 1)

```mermaid
flowchart TB
    subgraph Clients["Client Applications"]
        C["PlayHub Customer Mobile<br/>(Flutter / com.playhub.customer)"]
        P["PlayHub Partner Mobile<br/>(Flutter / com.playhub.partner)"]
        A["PlayHub Admin Console<br/>(React 19 + Vite + Tailwind)"]
    end

    subgraph Packages["Shared Packages"]
        P_DT["shared_design_tokens"]
        P_UI["shared_ui"]
        P_MOD["shared_models"]
        P_API["shared_api_contracts"]
        P_VAL["shared_validation"]
        P_UTL["shared_utilities"]
    end

    subgraph Backend["NestJS Enterprise API Platform (backend/)"]
        API["REST API + ValidationPipe + AuditInterceptor"]
        WS["Socket.IO ChatGateway (/chat)"]
        AUTH["Auth + JwtStrategy + RBAC Guards"]
        CORE["Bookings, Availability, Pricing, Customer, Partners, Finance"]
        CONN["ConnectorRegistry (10 Provider Categories)"]
    end

    subgraph Data["Data & Async Infrastructure"]
        PG["PostgreSQL 16 (Prisma ORM + GIST Exclusion)"]
        REDIS["Redis / Valkey 8 (Cache + Locks + BullMQ Queues)"]
        EXT["External Gateways (Razorpay, Stripe, Nominatim, Resend, S3)"]
    end

    C --> Packages
    P --> Packages
    A --> P_API
    C -->|HTTPS /api/v1| API
    C -->|WSS /chat| WS
    P -->|HTTPS /api/v1| API
    A -->|HTTPS /api/v1| API

    API --> AUTH --> CORE
    CORE --> CONN --> EXT
    CORE --> PG
    CORE --> REDIS
    WS --> PG
```

## 2. Monorepo Dependency Graph (Diagram 2)

```mermaid
flowchart LR
    ROOT["Monorepo Root (Dart Workspace + npm Workspace)"]
    CUST["apps/customer"]
    PART["apps/partner"]
    ADM["apps/admin"]
    BACK["backend/"]

    DT["packages/shared_design_tokens"]
    UI["packages/shared_ui"]
    MOD["packages/shared_models"]
    API["packages/shared_api_contracts"]
    VAL["packages/shared_validation"]
    UTL["packages/shared_utilities"]

    ROOT --> CUST
    ROOT --> PART
    ROOT --> ADM
    ROOT --> BACK

    CUST --> UI --> DT
    CUST --> MOD --> UTL
    CUST --> API
    CUST --> VAL

    PART --> UI
    PART --> MOD
    PART --> API
    PART --> VAL

    ADM --> API
```
