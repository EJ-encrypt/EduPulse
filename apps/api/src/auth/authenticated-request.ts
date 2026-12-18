import type { Request } from 'express';

import type { AuthenticatedUser } from './strategies/jwt.strategy';

/** A request that has passed JwtAuthGuard: `user` is always set. */
export interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
}
