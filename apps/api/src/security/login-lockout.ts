/**
 * Locks an account after too many wrong passwords, wherever they come from.
 *
 * The per-route rate limits key on IP address, but on the cloud setup every
 * request reaches the API through the web host's proxy, and student PINs are
 * only 5 digits. Without this, an attacker could slowly guess PINs across
 * many students. After MAX_FAILURES wrong passwords within WINDOW_MS the
 * account is locked for LOCK_MS. A successful login or an admin resetting
 * the password clears it.
 *
 * Kept in memory: the API runs as a single instance, and a restart simply
 * clears all locks.
 */
export const LOGIN_LOCKOUT = {
  MAX_FAILURES: 20,
  WINDOW_MS: 60 * 60_000,
  LOCK_MS: 60 * 60_000,
} as const;

interface Entry {
  failures: number[];
  lockedUntil: number | null;
}

const entries = new Map<string, Entry>();

export function isLoginLocked(userId: string, now = Date.now()): boolean {
  const entry = entries.get(userId);
  if (!entry?.lockedUntil) return false;
  if (now < entry.lockedUntil) return true;
  entries.delete(userId);
  return false;
}

/** Records a wrong password. Returns true if the account is now locked. */
export function recordLoginFailure(userId: string, now = Date.now()): boolean {
  const entry = entries.get(userId) ?? { failures: [], lockedUntil: null };
  entry.failures = entry.failures.filter(
    (t) => now - t < LOGIN_LOCKOUT.WINDOW_MS,
  );
  entry.failures.push(now);
  if (entry.failures.length >= LOGIN_LOCKOUT.MAX_FAILURES) {
    entry.lockedUntil = now + LOGIN_LOCKOUT.LOCK_MS;
    entry.failures = [];
  }
  entries.set(userId, entry);
  return entry.lockedUntil !== null;
}

export function clearLoginFailures(userId: string): void {
  entries.delete(userId);
}
