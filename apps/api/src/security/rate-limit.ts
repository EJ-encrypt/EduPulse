import type { ThrottlerModuleOptions } from '@nestjs/throttler';

/**
 * Rate limits for unauthenticated endpoints (login, token refresh, school
 * sign-up). They are applied per route with `@UseGuards(ThrottlerGuard)`,
 * not globally, so normal authenticated traffic is never throttled.
 *
 * Schools often put a whole classroom behind a single public IP address, so
 * the per-IP limit is deliberately generous. Password guessing is stopped by
 * the much tighter per-account limit, which is keyed on IP + identifier so an
 * attacker cannot lock a real student out from another network.
 *
 * Behind a proxy that is not trusted (TRUST_PROXY unset), every request
 * appears to come from the proxy, so the per-IP bucket is shared by everyone
 * using the site. RATE_LIMIT_PER_IP raises it for that case (the local school
 * server sets it); the per-account limit still stops password guessing.
 */
export const THROTTLE_PER_IP = 'perIp';
export const THROTTLE_PER_ACCOUNT = 'perAccount';

export const MINUTE_MS = 60_000;

interface TrackedRequest {
  ip?: string;
  socket?: { remoteAddress?: string };
  body?: { identifier?: unknown };
}

function clientIp(req: TrackedRequest): string {
  return req.ip ?? req.socket?.remoteAddress ?? 'unknown';
}

export const DEFAULT_PER_IP_LIMIT = 60;

export function rateLimitOptions(
  perIpLimit: number = DEFAULT_PER_IP_LIMIT,
): ThrottlerModuleOptions {
  return {
    throttlers: [
      {
        name: THROTTLE_PER_IP,
        ttl: MINUTE_MS,
        limit: perIpLimit,
      },
      {
        name: THROTTLE_PER_ACCOUNT,
        ttl: 15 * MINUTE_MS,
        limit: 10,
        getTracker: (req: TrackedRequest) => {
          const raw = req.body?.identifier;
          const identifier =
            typeof raw === 'string' ? raw.trim().toLowerCase() : '';

          return `${clientIp(req)}|${identifier}`;
        },
      },
    ],
  };
}
