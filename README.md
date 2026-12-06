# PlayHub Enterprise Sports Booking Monorepo

PlayHub is a multi-tenant sports venue discovery, slot reservation, payment settlement, and facility operations platform organized into **three independent applications**, **six shared workspace packages**, and a hardened **NestJS + Prisma + PostgreSQL + Redis/BullMQ backend**.

---

## Repository Structure

| Path | Purpose | Stack |
| :--- | :--- | :--- |
| `apps/customer/` | Customer mobile application (`com.playhub.customer`) | Flutter 3.47+, Riverpod, GoRouter, OpenStreetMap, QR Pass, Socket.io |
| `apps/partner/` | Partner operator mobile app (`com.playhub.partner`) | Flutter 3.47+, Riverpod, GoRouter, QR Gate Scanner, Multi-Tenant Ops |
| `apps/admin/` | Enterprise Admin Web Console (`@playhub/admin-console`) | React 19, TypeScript, Vite 6, Tailwind v4, Recharts, Vitest, Playwright |
| `packages/` | Shared design tokens, UI primitives, models, API contracts, validation, utilities | Dart Pub Workspace + TypeScript contracts |
| `backend/` | Unified NestJS + Prisma API server, WebSockets, Queues & Connectors | NestJS 10, Prisma 5, PostgreSQL 16, Redis/Valkey 8, BullMQ |
| `00_PROJECT_CONTROL/` .. `12_CONNECTORS_INTEGRATIONS/` | Enterprise PRDs, UI/UX specs, 12 Mermaid architecture diagrams, TRDs, OpenAPI, QA, Security & Runbooks | Markdown & OpenAPI 3.0.3 |
| `infrastructure/` | Render deployment checklists, Prometheus alerts, and PostgreSQL backup scripts | YAML, Shell, Markdown |
| `tools/scripts/` | Monorepo full verification & automation scripts (`verify-all.ps1`) | PowerShell |
| `load-tests/` | K6 discovery, availability, contention & webhook stress tests | k6 JavaScript |

---

## Quick Verification Commands

```powershell
# Run full monorepo verification (Backend, Admin Web, Customer App, Partner App)
powershell -ExecutionPolicy Bypass -File tools/scripts/verify-all.ps1
```

See [Master Documentation Index](00_PROJECT_CONTROL/00_MASTER_INDEX.md) and [Developer Setup Guide](07_DEVELOPMENT_GUIDES/01_DEVELOPER_SETUP_GUIDE.md) for detailed instructions.
