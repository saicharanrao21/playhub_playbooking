import { plainToInstance } from 'class-transformer';
import {
  IsEnum,
  IsNumber,
  IsString,
  validateSync,
  MinLength,
  IsOptional,
} from 'class-validator';

enum Environment {
  Development = 'development',
  Production = 'production',
  Test = 'test',
  Staging = 'staging',
}

class EnvironmentVariables {
  @IsEnum(Environment)
  NODE_ENV: Environment;

  @IsNumber()
  PORT: number;

  @IsString()
  @MinLength(10)
  DATABASE_URL: string;

  @IsString()
  @MinLength(32)
  JWT_ACCESS_SECRET: string;

  @IsString()
  @IsOptional()
  JWT_ACCESS_EXPIRES_IN?: string;

  @IsString()
  @MinLength(32)
  JWT_REFRESH_SECRET: string;

  @IsString()
  @IsOptional()
  JWT_REFRESH_EXPIRES_IN?: string;

  @IsString()
  @IsOptional()
  CORS_ORIGINS?: string;

  @IsString()
  @IsOptional()
  REDIS_URL?: string;

  @IsNumber()
  @IsOptional()
  THROTTLE_TTL?: number;

  @IsNumber()
  @IsOptional()
  THROTTLE_LIMIT?: number;

  @IsString()
  @IsOptional()
  LOG_LEVEL?: string;

  @IsString()
  @IsOptional()
  RESEND_API_KEY?: string;

  @IsString()
  @IsOptional()
  EMAIL_FROM?: string;

  @IsString()
  @IsOptional()
  RAZORPAY_KEY_ID?: string;

  @IsString()
  @IsOptional()
  RAZORPAY_KEY_SECRET?: string;

  @IsString()
  @IsOptional()
  RAZORPAY_WEBHOOK_SECRET?: string;

  @IsString()
  @IsOptional()
  STRIPE_SECRET_KEY?: string;

  @IsString()
  @IsOptional()
  STRIPE_WEBHOOK_SECRET?: string;

  @IsString()
  @IsOptional()
  PAYMENT_PROVIDER?: string;

  @IsString()
  @IsOptional()
  STORAGE_PROVIDER?: string;

  @IsString()
  @IsOptional()
  MEDIA_STORAGE_PROVIDER?: string;

  @IsString()
  @IsOptional()
  STORAGE_PUBLIC_BASE_URL?: string;

  @IsString()
  @IsOptional()
  MEDIA_PUBLIC_BASE_URL?: string;

  @IsString()
  @IsOptional()
  STORAGE_LOCAL_DIR?: string;

  @IsString()
  @IsOptional()
  STORAGE_S3_BUCKET?: string;

  @IsString()
  @IsOptional()
  STORAGE_S3_REGION?: string;

  @IsString()
  @IsOptional()
  STORAGE_ACCESS_KEY_ID?: string;

  @IsString()
  @IsOptional()
  STORAGE_SECRET_ACCESS_KEY?: string;

  @IsString()
  @IsOptional()
  STORAGE_ENDPOINT?: string;
}

export function validate(config: Record<string, any>) {
  // Support legacy MEDIA_STORAGE_PROVIDER mapping
  const normalizedConfig = {
    ...config,
    STORAGE_PROVIDER: config.STORAGE_PROVIDER || config.MEDIA_STORAGE_PROVIDER || 's3',
    STORAGE_PUBLIC_BASE_URL: config.STORAGE_PUBLIC_BASE_URL || config.MEDIA_PUBLIC_BASE_URL,
  };

  const validatedConfig = plainToInstance(EnvironmentVariables, normalizedConfig, {
    enableImplicitConversion: true,
  });

  const errors = validateSync(validatedConfig, {
    skipMissingProperties: false,
  });

  if (errors.length > 0) {
    throw new Error(`Environment validation failed: ${errors.toString()}`);
  }

  // Additional production strictness check
  if (validatedConfig.NODE_ENV === Environment.Production) {
    if (!validatedConfig.CORS_ORIGINS) {
      throw new Error('CORS_ORIGINS is required in production mode');
    }
    if (!validatedConfig.REDIS_URL) {
      throw new Error('REDIS_URL is required in production mode');
    }
  }

  return validatedConfig;
}
