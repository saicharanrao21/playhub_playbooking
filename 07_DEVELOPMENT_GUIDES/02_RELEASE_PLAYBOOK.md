# PlayHub Branching, Build & Release Playbook

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Release & Versioning Playbook |
| **Purpose** | Independent release procedures for Backend, Customer APK/AAB, Partner APK/AAB, and Admin Web SPA |
| **Owner** | Release Engineering |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Approved |
| **Related Docs** | [Developer Setup Guide](01_DEVELOPER_SETUP_GUIDE.md), [Infrastructure & Deployment](../10_INFRASTRUCTURE_DEPLOYMENT/01_INFRASTRUCTURE_AND_DEPLOYMENT.md) |
| **Scope** | CI/CD & App Store / Play Store / Web Releases |
| **References** | `.github/workflows/verify.yml`, `render.yaml` |

---

## Independent Release Tracks
1. **Backend (`backend/`)**: Built via `backend/Dockerfile`, executes `npx prisma migrate deploy` automatically on startup (`start:prod:migrate`). Never introduce destructive SQL drops or `migrate reset` in migrations.
2. **Customer App (`apps/customer`)**: Package ID `com.playhub.customer`. Release APK/AAB built with `--dart-define=PLAYHUB_ENV=production --dart-define=PLAYHUB_API_URL=https://api.playhub.app/api/v1`.
3. **Partner App (`apps/partner`)**: Package ID `com.playhub.partner`. Built independently with its own Play Store signing keystore.
4. **Admin SPA (`apps/admin`)**: Static Vite build (`dist/`) served behind CDN / WAF with strict CSP headers.
