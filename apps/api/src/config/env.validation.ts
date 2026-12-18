/**
 * Validates environment variables at startup so the API refuses to boot with
 * a missing or weak JWT secret instead of silently signing tokens with a
 * guessable value.
 */
const MIN_JWT_SECRET_LENGTH = 32;

/** Env values are strings in practice; anything else is treated as invalid. */
function text(value: unknown): string {
  return typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
    ? String(value)
    : '';
}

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
    !['lax', 'strict', 'none'].includes(text(sameSite))
  ) {
    errors.push('COOKIE_SAME_SITE must be one of: lax, strict, none.');
  }

  const secure = config.COOKIE_SECURE;
  if (secure !== undefined && !['true', 'false'].includes(text(secure))) {
    errors.push('COOKIE_SECURE must be true or false.');
  }
  if (text(secure) === 'false' && text(sameSite) === 'none') {
    errors.push('COOKIE_SAME_SITE=none requires COOKIE_SECURE=true.');
  }

  const perIp = config.RATE_LIMIT_PER_IP;
  if (perIp !== undefined && !/^[1-9]\d*$/.test(text(perIp))) {
    errors.push('RATE_LIMIT_PER_IP must be a positive whole number.');
  }

  const signup = config.SCHOOL_SIGNUP_ENABLED;
  if (signup !== undefined && !['true', 'false'].includes(text(signup))) {
    errors.push('SCHOOL_SIGNUP_ENABLED must be true or false.');
  }

  if (errors.length) {
    throw new Error(
      `Invalid environment configuration:\n- ${errors.join('\n- ')}`,
    );
  }

  return config;
}
