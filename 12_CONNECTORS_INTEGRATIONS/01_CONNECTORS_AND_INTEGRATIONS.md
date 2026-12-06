# External Connectors & Integrations Reference

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Connectors & Integration Catalog |
| **Purpose** | Documents supported providers, required environment credentials, security guarantees, and health probe behavior across all 10 categories |
| **Owner** | Integrations & Payments Architect |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Approved |
| **Related Docs** | [Security & RBAC Matrix](../09_SECURITY_COMPLIANCE/01_SECURITY_AND_RBAC_MATRIX.md) |
| **Scope** | `backend/src/connectors/` |
| **References** | `connector.types.ts`, `connector-registry.service.ts`, `connectors.controller.ts` |

---

## Connector Categories & Fail-Loud Policy
All external integrations resolve through `ConnectorRegistryService`. Secrets are read exclusively from environment variables and never stored in PostgreSQL `connector_configs`. Missing credentials trigger explicit `UNCONFIGURED` health telemetry or `ConnectorNotConfiguredException` (HTTP 503).

| Category | Supported Providers | Primary Required Env Variables |
| :--- | :--- | :--- |
| `PAYMENTS` | Razorpay, Stripe, Cashfree, Paytm, PayU, Wallet, Mock (Dev Only) | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` / `STRIPE_SECRET_KEY` |
| `EMAIL` | Resend, SendGrid, Mailgun | `RESEND_API_KEY` / `SENDGRID_API_KEY` / `MAILGUN_API_KEY` |
| `SMS` | Twilio, Vonage, Telnyx | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` |
| `WHATSAPP` | Meta Cloud API, Gupshup, Twilio WhatsApp | `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN` |
| `PUSH` | Firebase FCM, OneSignal | `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` |
| `STORAGE` | AWS S3, Cloudflare R2, Local Filesystem | `STORAGE_S3_BUCKET`, `STORAGE_ACCESS_KEY_ID`, `STORAGE_SECRET_ACCESS_KEY` |
| `MAPS` | Google Maps Geocoding, OpenStreetMap Nominatim | Optional `GOOGLE_MAPS_API_KEY` (Nominatim default) |
| `ANALYTICS` | Prometheus OpenMetrics, PostHog | Optional `POSTHOG_API_KEY` |
| `MONITORING` | Sentry, OpenTelemetry Collector | `SENTRY_DSN` / `OTEL_EXPORTER_OTLP_ENDPOINT` |
| `KYC` | Karza, Signzy, Manual Operations Review | `KARZA_API_KEY` / `SIGNZY_API_KEY` |
