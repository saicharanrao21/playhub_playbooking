import { ConfigService } from '@nestjs/config';

export interface BullMqRedisConnection {
  host: string;
  port: number;
  username?: string;
  password?: string;
  tls?: Record<string, never>;
}

/**
 * Resolves REDIS_URL from config. In production/staging, returns null when
 * REDIS_URL is unset so cloud deployments do not crash dialing localhost:6379.
 */
export function resolveRedisUrl(configService: ConfigService): string | null {
  const configured = configService.get<string>('REDIS_URL')?.trim();
  if (configured) {
    return configured;
  }

  const nodeEnv = configService.get<string>('NODE_ENV');
  if (nodeEnv === 'production') {
    return null;
  }

  return 'redis://localhost:6379';
}

export function parseBullMqRedisConnection(url: string): BullMqRedisConnection {
  try {
    const parsed = new URL(url);
    const connection: BullMqRedisConnection = {
      host: parsed.hostname || 'localhost',
      port: parseInt(parsed.port || '6379', 10),
    };
    if (parsed.username) {
      connection.username = decodeURIComponent(parsed.username);
    }
    if (parsed.password) {
      connection.password = decodeURIComponent(parsed.password);
    }
    if (parsed.protocol === 'rediss:') {
      connection.tls = {};
    }
    return connection;
  } catch (_) {
    return { host: 'localhost', port: 6379 };
  }
}
