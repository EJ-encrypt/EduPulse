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
 */
export const THROTTLE_PER_IP = 'perIp';
export const THROTTLE_PER_ACCOUNT = 'perAccount';

export const MINUTE_MS = 60_000;

function clientIp(req: Record<string, any>): string {
  return req.ip ?? req.socket?.remoteAddress ?? 'unknown';
}

export const rateLimitOptions: ThrottlerModuleOptions = {
  throttlers: [
    {
      name: THROTTLE_PER_IP,
      ttl: MINUTE_MS,
      limit: 60,
    },
    {
      name: THROTTLE_PER_ACCOUNT,
      ttl: 15 * MINUTE_MS,
      limit: 10,
      getTracker: (req) => {
        const identifier =
          typeof req.body?.identifier === 'string'
            ? req.body.identifier.trim().toLowerCase()
            : '';

        return `${clientIp(req)}|${identifier}`;
      },
    },
  ],
};
