# Infrastructure & Cloud Deployment Architecture

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Infrastructure & Deployment Guide |
| **Purpose** | Documents staging Render Blueprint architecture, container runtime, PostgreSQL/Valkey provisioning, and production cloud scaling target |
| **Owner** | DevOps & Infrastructure Lead |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Approved |
| **Related Docs** | [render.yaml](../render.yaml), [prometheus-alerts.yml](../infrastructure/monitoring/prometheus-alerts.yml), [Incident Runbook](../11_OPERATIONS_RUNBOOKS/01_OPERATIONS_AND_INCIDENT_RUNBOOK.md) |
| **Scope** | Staging (Render) & Production Cloud Target |
| **References** | `backend/Dockerfile`, `.github/workflows/verify.yml` |

---

## Staging Environment (Render Blueprint)
- **Web Service**: `playhub-backend-staging` (`dockerContext: backend`, `dockerfilePath: backend/Dockerfile`, health check `/api/v1/health/readiness`).
- **PostgreSQL 16**: `playhub-staging-db` wired via `DATABASE_URL`. Executes `npx prisma migrate deploy` cleanly prior to API listen.
- **Key-Value Store (Valkey 8)**: `playhub-staging-redis` wired via `REDIS_URL`. Automatic fallback to synchronous PostgreSQL execution if unavailable or restarting.
- **Alerts & Backups**: Prometheus alerting definitions in `infrastructure/monitoring/prometheus-alerts.yml` and pg_dump script in `infrastructure/backup/pg-backup.sh`.
