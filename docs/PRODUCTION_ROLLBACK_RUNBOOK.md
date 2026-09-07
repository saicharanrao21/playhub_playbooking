# PlayHub Production Rollback Runbook

## 1. Rollback Overview
If a production release candidate deployment encounters critical unexpected errors, follow this deterministic rollback runbook to safely revert backend containers, database migrations, and web/PWA assets.

---

## 2. Step-by-Step Rollback Execution

### Step 1: Revert Application Containers to Previous Stable Tag
```bash
# Pull previous stable image tag
docker pull registry.playhub.app/backend:v1.0.0-stable

# Update docker-compose service
docker-compose up -d --no-deps backend
```

### Step 2: Database Migration Safety Check
- PlayHub Prisma migrations are designed to be **forward-compatible and non-destructive**.
- Columns added in newer migrations are nullable or defaulted and will not break previous application versions.
- **If Rollback Migration is Required**:
  ```bash
  cd backend
  npx prisma migrate resolve --rolled-back <migration_name>
  ```

### Step 3: Web / PWA CDN Rollback
- Cloudflare / S3 Edge CDN:
  ```bash
  aws s3 sync build/web_v1.0.0-stable/ s3://playhub-web-cdn/ --delete
  ```

### Step 4: Verification After Rollback
1. Execute readiness health probe:
   ```bash
   curl -i https://api.playhub.app/api/v1/health/readiness
   ```
2. Verify customer login, court search, and booking flow.
