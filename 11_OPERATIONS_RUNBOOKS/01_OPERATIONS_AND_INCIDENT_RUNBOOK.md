# PlayHub SRE Operations, Incident & Recovery Runbook

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Operations & Incident Response Runbook |
| **Purpose** | Actionable runbooks for cold starts, Redis degradation, failed webhooks/DLQ retries, database backup restore, and rollbacks |
| **Owner** | Site Reliability Engineering |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Approved |
| **Related Docs** | [Infrastructure & Deployment](../10_INFRASTRUCTURE_DEPLOYMENT/01_INFRASTRUCTURE_AND_DEPLOYMENT.md), [pg-backup.sh](../infrastructure/backup/pg-backup.sh) |
| **Scope** | Backend API, PostgreSQL, Redis, Admin & Mobile Clients |
| **References** | `backend/src/health/health.controller.ts`, `backend/src/webhooks/` |

---

## Standard Operating Procedures
1. **Health Triage**: Check `GET /api/v1/health` (liveness) and `GET /api/v1/health/readiness` (PostgreSQL, Redis, BullMQ readiness), or inspect **Infra & Queues** in `apps/admin` (`/infrastructure`).
2. **Webhook Dead-Letter Recovery**: Inspect failed webhook entries in `/admin/webhooks/dlq`, confirm provider webhook signature header configuration (`RAZORPAY_WEBHOOK_SECRET` / `STRIPE_WEBHOOK_SECRET`), and retry queue jobs via `/admin/queues/:name/retry-failed`.
3. **Database Migration Policy**: Only non-destructive additive migrations may be added under `backend/prisma/migrations/`. Never run `prisma migrate reset` on staging or production databases.
4. **Backup & Restore**: Run `infrastructure/backup/pg-backup.sh` prior to major releases; restore using `gunzip < dump.sql.gz | psql $DATABASE_URL`.
