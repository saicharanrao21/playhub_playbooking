# PlayHub Production Environment Variable Reference

This document serves as the authoritative reference for all production environment variables consumed by the PlayHub NestJS backend and build pipelines.

| Variable Name | Required | Type | Secret | Default / Example | Purpose / Description |
| :--- | :---: | :---: | :---: | :--- | :--- |
| **`NODE_ENV`** | Yes | Enum | No | `production` | Environment mode (`production`, `staging`, `development`) |
| **`PORT`** | Yes | Number | No | `3000` | Port for NestJS backend process |
| **`API_PREFIX`** | No | String | No | `api/v1` | Global API route prefix |
| **`DATABASE_URL`** | Yes | String | **YES** | `postgresql://user:pass@db:5432/playhub?schema=public` | PostgreSQL 15 connection URI |
| **`REDIS_URL`** | Yes | String | **YES** | `redis://redis:6379` | Redis 7 connection URI for caching, locks & BullMQ |
| **`JWT_ACCESS_SECRET`** | Yes | String | **YES** | `min-32-character-access-secret-key-12345` | Secret key for signing short-lived JWT access tokens |
| **`JWT_ACCESS_EXPIRES_IN`** | No | String | No | `15m` | Access token TTL duration |
| **`JWT_REFRESH_SECRET`** | Yes | String | **YES** | `min-32-character-refresh-secret-key-12345` | Secret key for signing long-lived JWT refresh tokens |
| **`JWT_REFRESH_EXPIRES_IN`** | No | String | No | `7d` | Refresh token TTL duration |
| **`CORS_ORIGINS`** | Yes | String | No | `https://playhub.app,https://admin.playhub.app` | Comma-separated list of allowed production Web origins |
| **`STORAGE_PROVIDER`** | Yes | Enum | No | `s3` | Object storage provider (`s3`, `r2`, `local`) |
| **`STORAGE_S3_BUCKET`** | Yes | String | No | `playhub-media-prod` | S3 / R2 bucket name |
| **`STORAGE_S3_REGION`** | Yes | String | No | `ap-south-1` | AWS S3 or Cloudflare R2 region |
| **`STORAGE_ENDPOINT`** | Optional | String | No | `https://<account-id>.r2.cloudflarestorage.com` | Custom endpoint URI for Cloudflare R2 |
| **`STORAGE_ACCESS_KEY_ID`** | Yes | String | **YES** | `AKIA...` | S3 / R2 IAM access key ID |
| **`STORAGE_SECRET_ACCESS_KEY`** | Yes | String | **YES** | `wJalrXUtnFEMI...` | S3 / R2 IAM secret access key |
| **`STORAGE_PUBLIC_BASE_URL`** | Yes | String | No | `https://cdn.playhub.app` | Public CDN base URL for venue media |
| **`RAZORPAY_KEY_ID`** | Yes | String | No | `rzp_live_...` | Razorpay merchant Key ID |
| **`RAZORPAY_KEY_SECRET`** | Yes | String | **YES** | `live_secret_...` | Razorpay merchant Key Secret |
| **`RAZORPAY_WEBHOOK_SECRET`** | Yes | String | **YES** | `whsec_rzp_...` | Razorpay webhook HMAC-SHA256 signature secret |
| **`STRIPE_SECRET_KEY`** | Yes | String | **YES** | `sk_live_...` | Stripe merchant Secret Key |
| **`STRIPE_WEBHOOK_SECRET`** | Yes | String | **YES** | `whsec_stripe_...` | Stripe webhook signature secret |
| **`RESEND_API_KEY`** | Yes | String | **YES** | `re_...` | Resend email provider API key |
| **`EMAIL_FROM`** | Yes | String | No | `PlayHub <notifications@playhub.app>` | Sender email address for transactional alerts |
