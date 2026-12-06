# Render Staging Deployment Checklist

1. Verify `render.yaml` points `dockerContext: backend` and `dockerfilePath: backend/Dockerfile`.
2. Ensure environment variables `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `QR_SIGNING_SECRET`, and `CORS_ORIGINS` are configured in Render Dashboard.
3. Verify `GET /api/v1/health/readiness` returns HTTP 200 after deployment (`prisma migrate deploy` runs automatically before NestJS binds `$PORT`).
4. Confirm mobile apps point to `https://playhub-backend-staging.onrender.com/api/v1` with `60s` cold-start timeouts.
