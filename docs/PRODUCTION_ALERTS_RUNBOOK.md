# PlayHub Production Alerts & Operations Runbook

## 1. Overview & Telemetry
PlayHub uses Prometheus metrics (`GET /api/v1/metrics`) and structured JSON logs (`StructuredLoggerService`) to track system health. This runbook defines alert triggers, investigation steps, and mitigation procedures.

---

## 2. Production Alert Definitions

### Alert 1: `HighApiLatencyP95`
- **Prometheus Expression**: `histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le)) > 0.3`
- **Severity**: Warning
- **Trigger**: p95 API response time exceeds 300 ms for 3 consecutive minutes.
- **Investigation Procedure**:
  1. Check `http_request_duration_seconds` grouped by `route` to identify slow endpoints.
  2. Inspect Redis cache hit ratio metric (`playhub_cache_operations_total`). If cache hit ratio dropped below 60%, check Redis connection health.
  3. Inspect PostgreSQL connection pool metrics.
- **Mitigation**:
  - If Redis is unresponsive, flush stale keys or restart Redis node (`docker-compose restart redis`).
  - Scale backend instances horizontally if CPU utilization exceeds 85%.

---

### Alert 2: `HighBookingTransactionDurationP99`
- **Prometheus Expression**: `histogram_quantile(0.99, sum(rate(playhub_booking_duration_seconds_bucket[5m])) by (le)) > 0.8`
- **Severity**: Critical
- **Trigger**: p99 booking reservation transaction time exceeds 800 ms.
- **Investigation Procedure**:
  1. Check PostgreSQL `pg_stat_activity` for transaction lock contention.
  2. Verify that concurrent booking attempts on the same facility are returning 409 Conflict as expected.
- **Mitigation**:
  - Terminate long-running database queries if blocking `Serializable` transaction commits.

---

### Alert 3: `WebhookProcessingFailureSpike`
- **Prometheus Expression**: `increase(playhub_webhooks_total{status="failed"}[10m]) > 5`
- **Severity**: High
- **Trigger**: More than 5 payment webhook jobs fail within 10 minutes.
- **Investigation Procedure**:
  1. Open Admin Operations Console at `/admin-dashboard/webhooks`.
  2. Inspect failed webhook logs (`GET /api/v1/admin/webhooks?status=FAILED`).
  3. Check `lastError` trace (e.g. invalid signature, missing payment record, gateway mismatch).
- **Mitigation**:
  - If gateway signature secret changed, update `RAZORPAY_WEBHOOK_SECRET` or `STRIPE_WEBHOOK_SECRET`.
  - Re-queue failed webhook jobs using Admin retry button (`POST /api/v1/admin/webhooks/:id/retry`).

---

### Alert 4: `FinancialReconciliationDiscrepancy`
- **Prometheus Expression**: `playhub_reconciliation_discrepancies{status="discrepancies"} > 0`
- **Severity**: Critical
- **Trigger**: Nightly reconciliation job detects double-entry ledger balance mismatch.
- **Investigation Procedure**:
  1. Inspect `reconciliation_reports` table for discrepancy details.
  2. Check `financial_transactions` and `ledger_entries` for unbalanced rows (`Sum(Debit) != Sum(Credit)`).
- **Mitigation**:
  - Issue manual financial adjustment via Admin Console (`POST /api/v1/admin/finance/adjustments`).
