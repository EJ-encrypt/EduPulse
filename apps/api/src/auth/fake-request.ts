import type { AuthenticatedRequest } from './authenticated-request';

/**
 * For unit tests that call a controller directly: wraps a partial request so
 * it type-checks as one that passed JwtAuthGuard. Only the fields the test
 * gives are real.
 */
export function fakeRequest(partial: object): AuthenticatedRequest {
  return partial as AuthenticatedRequest;
}
