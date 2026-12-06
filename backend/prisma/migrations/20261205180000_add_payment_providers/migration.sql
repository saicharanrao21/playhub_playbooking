-- Non-destructive additive PaymentProvider enum values
ALTER TYPE "PaymentProvider" ADD VALUE IF NOT EXISTS 'CASHFREE';
ALTER TYPE "PaymentProvider" ADD VALUE IF NOT EXISTS 'PAYTM';
ALTER TYPE "PaymentProvider" ADD VALUE IF NOT EXISTS 'PAYU';
ALTER TYPE "PaymentProvider" ADD VALUE IF NOT EXISTS 'WALLET';
