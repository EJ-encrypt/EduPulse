/**
 * Validates environment variables at startup so the API refuses to boot with
 * a missing or weak JWT secret instead of silently signing tokens with a
 * guessable value.
 */
const MIN_JWT_SECRET_LENGTH = 32;

export function validateEnv(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const errors: string[] = [];

  const jwtSecret = config.JWT_SECRET;
  if (typeof jwtSecret !== 'string' || jwtSecret.trim() === '') {
    errors.push('JWT_SECRET is not set.');
  } else if (jwtSecret.length < MIN_JWT_SECRET_LENGTH) {
    errors.push(
      `JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters long.`,
    );
  }

  if (typeof config.DATABASE_URL !== 'string' || config.DATABASE_URL === '') {
    errors.push('DATABASE_URL is not set.');
  }

  const sameSite = config.COOKIE_SAME_SITE;
  if (
    sameSite !== undefined &&
    !['lax', 'strict', 'none'].includes(String(sameSite))
  ) {
    errors.push('COOKIE_SAME_SITE must be one of: lax, strict, none.');
  }

  if (errors.length) {
    throw new Error(
      `Invalid environment configuration:\n- ${errors.join('\n- ')}`,
    );
  }

  return config;
}
