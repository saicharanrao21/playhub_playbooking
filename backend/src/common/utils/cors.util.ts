/** Parses comma-separated CORS origins from configuration. */
export function parseCorsOrigins(raw?: string): string[] {
  return (raw || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

/** Validates incoming browser/WebSocket origin against environment and configured CORS allowlist. */
export function isCorsOriginAllowed(
  origin: string | undefined,
  rawAllowedOrigins: string | undefined,
  nodeEnv: string | undefined,
): boolean {
  if (!origin || nodeEnv !== 'production') {
    return true;
  }
  const allowedOrigins = parseCorsOrigins(rawAllowedOrigins);
  return allowedOrigins.includes('*') || allowedOrigins.includes(origin);
}
