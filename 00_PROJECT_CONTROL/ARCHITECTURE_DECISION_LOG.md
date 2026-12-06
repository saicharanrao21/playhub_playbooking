# Architecture Decision Log (ADL)

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Architecture Decision Log |
| **Purpose** | Immutable record of strategic technical decisions, trade-offs, and constraints across the PlayHub platform |
| **Owner** | Principal Software Architect |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Approved |
| **Related Docs** | [System Architecture Overview](../04_ARCHITECTURE/01_SYSTEM_OVERVIEW.md) |
| **Scope** | Monorepo Topology, Mobile & Web Stacks, Data Concurrency, Security, Connectors |
| **References** | `render.yaml`, `backend/prisma/schema.prisma`, `pubspec.yaml` |

---

## Decision Records

### ADR-001: Three Independent Applications Over Role-Toggled Monolith
- **Decision**: Split the single Flutter app into three dedicated apps (`apps/customer`, `apps/partner`, `apps/admin`) sharing typed contracts (`packages/*`) and one NestJS backend (`backend/`).
- **Rationale**: Customer, Partner, and Admin personas have incompatible UX densities, security boundaries, release cadences, and Android bundle footprints. Admin governance requires high-density sortable tables, multi-chart analytics, and desktop-first workflows best delivered via a dedicated React SPA.
- **Consequences**: Separate build artifacts (`com.playhub.customer`, `com.playhub.partner`, `@playhub/admin-console`), independent release cycles, and strict RBAC boundary enforcement.

### ADR-002: React 19 + TypeScript + Vite + Tailwind for PlayHub Admin Console
- **Decision**: Build `apps/admin` as a dedicated responsive web application (`apps/admin/package.json`) with React Router, Recharts, Lucide icons, Vitest unit tests, and Playwright E2E tests.
- **Rationale**: Superior keyboard/mouse ergonomics, rapid table filtering, compact bundle size (~10x smaller than Flutter Web CanvasKit), and automated DOM/accessibility E2E testability.

### ADR-003: Preservation of Single NestJS + Prisma Backend at `backend/`
- **Decision**: Retain the backend at `backend/` with additive non-destructive Prisma migrations.
- **Rationale**: `render.yaml` Blueprint (`playhub-backend-staging`) points `dockerContext: backend` and `dockerfilePath: backend/Dockerfile` and runs live staging PG 16 and Valkey 8 services. Preserving pathing avoids deployment drift or data loss.

### ADR-004: Native Dart Pub Workspace + Shared Packages
- **Decision**: Adopt Dart 3.12+ Pub Workspace (`workspace:` in root `pubspec.yaml`, `resolution: workspace` in `packages/shared_*` and `apps/customer`/`apps/partner`).
- **Rationale**: Guarantees single lockfile version consistency across mobile apps while enforcing strict package isolation.

### ADR-005: Strict Connector Registry Without Secrets in Database
- **Decision**: Persist only provider selection, fallback priority, enablement flags, health status, and non-secret parameters in `connector_configs`; source secrets strictly from environment variables (`ConfigService`).
- **Rationale**: Prevents accidental exposure of API keys or tokens in DB backups/logs while permitting instant Admin hot-switching and live connectivity verification. Unconfigured gateways fail loudly with explicit missing-credential exceptions rather than returning spoofed success.

### ADR-006: Free-Tier Cold-Start Resilience & Redis Degradation
- **Decision**: Set mobile `Dio` timeouts to 60 seconds, execute critical webhooks/reports synchronously if Redis/BullMQ is disabled, and return clean JSON health indicators without crashing process startup.
- **Rationale**: Render Free PostgreSQL/web dynos can sleep after 15 minutes of inactivity; 10s mobile timeouts cause spurious login failures during wake-up windows.
