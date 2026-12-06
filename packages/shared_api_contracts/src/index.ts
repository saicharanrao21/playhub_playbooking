export type AccountStatus = 'ACTIVE' | 'SUSPENDED' | 'BANNED';
export type VenueStatus = 'DRAFT' | 'PENDING_REVIEW' | 'ACTIVE' | 'PAUSED' | 'REJECTED';
export type KYCStatus = 'DRAFT' | 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED';
export type BookingStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REJECTED'
  | 'NO_SHOW';
export type PaymentStatus = 'INITIATED' | 'CAPTURED' | 'FAILED' | 'CANCELLED' | 'REFUNDED' | 'PARTIALLY_REFUNDED';

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
}

export interface ApiUser {
  id: string;
  email: string;
  fullName: string;
  phoneNumber?: string | null;
  status: AccountStatus;
  isPlatformAdmin: boolean;
  platformRole?: string | null;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  createdAt?: string;
}

export interface ConnectorSummary {
  category: string;
  label: string;
  description: string;
  activeProvider: string;
  fallbackOrder: string[];
  isEnabled: boolean;
  healthStatus: 'HEALTHY' | 'DEGRADED' | 'UNCONFIGURED' | 'UNKNOWN';
  lastCheckedAt: string | null;
  activeConfigured: boolean;
  providers: Array<{
    id: string;
    name: string;
    requiredEnvKeys: string[];
    isConfigured: boolean;
    missingEnvKeys: string[];
    blockedInProduction: boolean;
    sandboxSafe: boolean;
  }>;
}
