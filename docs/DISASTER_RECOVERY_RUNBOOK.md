# PlayHub Disaster Recovery & Backup Runbook

## 1. PostgreSQL Backup & Point-In-Time Recovery (PITR) Strategy
PlayHub's database architecture uses PostgreSQL 15 with automated daily base backups and continuous Write-Ahead Logging (WAL) archiving.

### A. Automated Daily Backup Procedure
- **Schedule**: Every day at 01:00 UTC.
- **Command**:
  ```bash
  pg_dump -h db.playhub.app -U playhub -F c -b -v -f /backups/playhub_daily_$(date +%Y%m%d).dump playhub
  ```
- **Retention**: Daily backups retained for 30 days in encrypted S3 private storage.

### B. Point-In-Time Recovery (PITR) Restore Procedure
To restore the production database to a specific timestamp before an incident (e.g., `2026-09-05 14:30:00 UTC`):

1. **Stop Application Backend Instances**:
   ```bash
   docker-compose stop backend
   ```
2. **Provision Fresh PostgreSQL Recovery Instance**.
3. **Restore Base Dump**:
   ```bash
   pg_restore -h new-db -U playhub -d playhub -v /backups/playhub_daily_20260905.dump
   ```
4. **Configure `recovery.signal` and `postgresql.conf`**:
   ```ini
   restore_command = 'aws s3 cp s3://playhub-wal-archive/%f %p'
   recovery_target_time = '2026-09-05 14:30:00 UTC'
   ```
5. **Start Recovery Database and Verify Balance**:
   - Run financial ledger check query (`SUM(debit) == SUM(credit)`).
6. **Point Backend to Recovered Database and Restart Containers**.

---

## 2. Redis Recovery
- Redis 7 stores non-authoritative session tokens, cache keys, and BullMQ queue state.
- **In Case of Redis Crash / Total Data Loss**:
  1. Restart Redis container (`docker-compose restart redis`).
  2. Backend reconnects automatically via `RedisService` lazy retry strategy.
  3. `QueueService` re-registers scheduled repeatable jobs (`nightly-reconciliation`) on startup.
  4. Active customer sessions re-authenticate cleanly via refresh tokens stored in PostgreSQL `sessions` table.
