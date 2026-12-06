export type ConnectorCategory =
  | 'PAYMENTS'
  | 'EMAIL'
  | 'SMS'
  | 'WHATSAPP'
  | 'PUSH'
  | 'STORAGE'
  | 'MAPS'
  | 'ANALYTICS'
  | 'MONITORING'
  | 'KYC';

export interface ProviderDefinition {
  id: string;
  name: string;
  requiredEnvKeys: string[];
  optionalEnvKeys?: string[];
  supportsHealthCheck: boolean;
  sandboxSafe: boolean;
}

export const CONNECTOR_CATALOG: Record<
  ConnectorCategory,
  {
    label: string;
    description: string;
    defaultProvider: string;
    providers: ProviderDefinition[];
  }
> = {
  PAYMENTS: {
    label: 'Payment Gateways',
    description: 'Checkout orders, payment verification, refunds, and webhook signature checks',
    defaultProvider: 'RAZORPAY',
    providers: [
      { id: 'RAZORPAY', name: 'Razorpay', requiredEnvKeys: ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET'], optionalEnvKeys: ['RAZORPAY_WEBHOOK_SECRET'], supportsHealthCheck: true, sandboxSafe: true },
      { id: 'STRIPE', name: 'Stripe', requiredEnvKeys: ['STRIPE_SECRET_KEY'], optionalEnvKeys: ['STRIPE_WEBHOOK_SECRET'], supportsHealthCheck: true, sandboxSafe: true },
      { id: 'CASHFREE', name: 'Cashfree Payments', requiredEnvKeys: ['CASHFREE_APP_ID', 'CASHFREE_SECRET_KEY'], supportsHealthCheck: true, sandboxSafe: true },
      { id: 'PAYTM', name: 'Paytm PG', requiredEnvKeys: ['PAYTM_MID', 'PAYTM_MERCHANT_KEY'], supportsHealthCheck: true, sandboxSafe: true },
      { id: 'PAYU', name: 'PayU India', requiredEnvKeys: ['PAYU_MERCHANT_KEY', 'PAYU_MERCHANT_SALT'], supportsHealthCheck: true, sandboxSafe: true },
      { id: 'WALLET', name: 'PlayHub Internal Wallet', requiredEnvKeys: [], supportsHealthCheck: true, sandboxSafe: true },
      { id: 'MOCK', name: 'Mock Test Gateway (Dev Only)', requiredEnvKeys: [], supportsHealthCheck: true, sandboxSafe: false },
    ],
  },
  EMAIL: {
    label: 'Transactional Email',
    description: 'Booking confirmations, OTP emails, invoices, and partner alerts',
    defaultProvider: 'RESEND',
    providers: [
      { id: 'RESEND', name: 'Resend API', requiredEnvKeys: ['RESEND_API_KEY'], optionalEnvKeys: ['EMAIL_FROM'], supportsHealthCheck: true, sandboxSafe: true },
      { id: 'SENDGRID', name: 'SendGrid', requiredEnvKeys: ['SENDGRID_API_KEY'], optionalEnvKeys: ['EMAIL_FROM'], supportsHealthCheck: true, sandboxSafe: true },
      { id: 'MAILGUN', name: 'Mailgun', requiredEnvKeys: ['MAILGUN_API_KEY', 'MAILGUN_DOMAIN'], supportsHealthCheck: true, sandboxSafe: true },
    ],
  },
  SMS: {
    label: 'SMS & OTP Delivery',
    description: 'Mobile OTP verification and booking check-in reminders',
    defaultProvider: 'TWILIO',
    providers: [
      { id: 'TWILIO', name: 'Twilio SMS', requiredEnvKeys: ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_FROM_NUMBER'], supportsHealthCheck: true, sandboxSafe: true },
      { id: 'VONAGE', name: 'Vonage SMS', requiredEnvKeys: ['VONAGE_API_KEY', 'VONAGE_API_SECRET'], supportsHealthCheck: true, sandboxSafe: true },
      { id: 'TELNYX', name: 'Telnyx', requiredEnvKeys: ['TELNYX_API_KEY'], supportsHealthCheck: true, sandboxSafe: true },
    ],
  },
  WHATSAPP: {
    label: 'WhatsApp Business',
    description: 'QR tickets and arrival notifications over WhatsApp',
    defaultProvider: 'META_CLOUD',
    providers: [
      { id: 'META_CLOUD', name: 'Meta WhatsApp Cloud API', requiredEnvKeys: ['WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_ACCESS_TOKEN'], supportsHealthCheck: true, sandboxSafe: true },
      { id: 'GUPSHUP', name: 'Gupshup', requiredEnvKeys: ['GUPSHUP_API_KEY', 'GUPSHUP_SOURCE_NUMBER'], supportsHealthCheck: true, sandboxSafe: true },
      { id: 'TWILIO_WHATSAPP', name: 'Twilio WhatsApp', requiredEnvKeys: ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN'], supportsHealthCheck: true, sandboxSafe: true },
    ],
  },
  PUSH: {
    label: 'Mobile Push Notifications',
    description: 'FCM / OneSignal real-time customer and partner push alerts',
    defaultProvider: 'FIREBASE_FCM',
    providers: [
      { id: 'FIREBASE_FCM', name: 'Firebase Cloud Messaging', requiredEnvKeys: ['FIREBASE_PROJECT_ID', 'FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY'], supportsHealthCheck: true, sandboxSafe: true },
      { id: 'ONESIGNAL', name: 'OneSignal', requiredEnvKeys: ['ONESIGNAL_APP_ID', 'ONESIGNAL_API_KEY'], supportsHealthCheck: true, sandboxSafe: true },
    ],
  },
  STORAGE: {
    label: 'Object & Media Storage',
    description: 'Venue photos, KYC documents, and generated PDF reports',
    defaultProvider: 'LOCAL_FS',
    providers: [
      { id: 'AWS_S3', name: 'Amazon S3', requiredEnvKeys: ['STORAGE_S3_BUCKET', 'STORAGE_ACCESS_KEY_ID', 'STORAGE_SECRET_ACCESS_KEY'], supportsHealthCheck: true, sandboxSafe: true },
      { id: 'CLOUDFLARE_R2', name: 'Cloudflare R2', requiredEnvKeys: ['STORAGE_S3_BUCKET', 'STORAGE_ENDPOINT', 'STORAGE_ACCESS_KEY_ID', 'STORAGE_SECRET_ACCESS_KEY'], supportsHealthCheck: true, sandboxSafe: true },
      { id: 'LOCAL_FS', name: 'Local Filesystem Storage', requiredEnvKeys: [], optionalEnvKeys: ['STORAGE_LOCAL_DIR'], supportsHealthCheck: true, sandboxSafe: true },
    ],
  },
  MAPS: {
    label: 'Maps & Geocoding',
    description: 'Forward/reverse geocoding and coordinate resolution for venue discovery',
    defaultProvider: 'OPENSTREETMAP_NOMINATIM',
    providers: [
      { id: 'GOOGLE_MAPS', name: 'Google Maps Geocoding API', requiredEnvKeys: ['GOOGLE_MAPS_API_KEY'], supportsHealthCheck: true, sandboxSafe: true },
      { id: 'OPENSTREETMAP_NOMINATIM', name: 'OpenStreetMap Nominatim', requiredEnvKeys: [], optionalEnvKeys: ['NOMINATIM_BASE_URL'], supportsHealthCheck: true, sandboxSafe: true },
    ],
  },
  ANALYTICS: {
    label: 'Metrics & Product Analytics',
    description: 'Prometheus telemetry and behavioral funnel analytics',
    defaultProvider: 'PROMETHEUS',
    providers: [
      { id: 'PROMETHEUS', name: 'Prometheus OpenMetrics', requiredEnvKeys: [], supportsHealthCheck: true, sandboxSafe: true },
      { id: 'POSTHOG', name: 'PostHog', requiredEnvKeys: ['POSTHOG_API_KEY'], supportsHealthCheck: true, sandboxSafe: true },
    ],
  },
  MONITORING: {
    label: 'Error Tracking & APM',
    description: 'Exception reporting, distributed tracing, and alerting',
    defaultProvider: 'SENTRY',
    providers: [
      { id: 'SENTRY', name: 'Sentry DSN', requiredEnvKeys: ['SENTRY_DSN'], supportsHealthCheck: true, sandboxSafe: true },
      { id: 'OTEL', name: 'OpenTelemetry Collector', requiredEnvKeys: ['OTEL_EXPORTER_OTLP_ENDPOINT'], supportsHealthCheck: true, sandboxSafe: true },
    ],
  },
  KYC: {
    label: 'Partner KYC Verification',
    description: 'PAN, GSTIN, and bank penny-drop verification for partner onboarding',
    defaultProvider: 'MANUAL_REVIEW',
    providers: [
      { id: 'KARZA', name: 'Karza Verification', requiredEnvKeys: ['KARZA_API_KEY'], supportsHealthCheck: true, sandboxSafe: true },
      { id: 'SIGNZY', name: 'Signzy KYC', requiredEnvKeys: ['SIGNZY_API_KEY'], supportsHealthCheck: true, sandboxSafe: true },
      { id: 'MANUAL_REVIEW', name: 'PlayHub Operations Manual KYC', requiredEnvKeys: [], supportsHealthCheck: true, sandboxSafe: true },
    ],
  },
};
