import {
  clearLoginFailures,
  isLoginLocked,
  LOGIN_LOCKOUT,
  recordLoginFailure,
} from './login-lockout';

describe('login lockout', () => {
  const user = 'user-1';
  const t0 = 1_000_000;

  afterEach(() => clearLoginFailures(user));

  it('locks after the maximum wrong passwords within the window', () => {
    for (let i = 0; i < LOGIN_LOCKOUT.MAX_FAILURES - 1; i++) {
      expect(recordLoginFailure(user, t0 + i)).toBe(false);
    }
    expect(isLoginLocked(user, t0 + 100)).toBe(false);
    expect(recordLoginFailure(user, t0 + 100)).toBe(true);
    expect(isLoginLocked(user, t0 + 101)).toBe(true);
  });

  it('unlocks once the lock time has passed', () => {
    for (let i = 0; i < LOGIN_LOCKOUT.MAX_FAILURES; i++) {
      recordLoginFailure(user, t0);
    }
    expect(isLoginLocked(user, t0 + LOGIN_LOCKOUT.LOCK_MS - 1)).toBe(true);
    expect(isLoginLocked(user, t0 + LOGIN_LOCKOUT.LOCK_MS)).toBe(false);
  });

  it('forgets failures older than the window', () => {
    for (let i = 0; i < LOGIN_LOCKOUT.MAX_FAILURES - 1; i++) {
      recordLoginFailure(user, t0);
    }
    expect(recordLoginFailure(user, t0 + LOGIN_LOCKOUT.WINDOW_MS)).toBe(false);
  });

  it('is cleared by a successful login or password reset', () => {
    for (let i = 0; i < LOGIN_LOCKOUT.MAX_FAILURES; i++) {
      recordLoginFailure(user, t0);
    }
    clearLoginFailures(user);
    expect(isLoginLocked(user, t0 + 1)).toBe(false);
  });
});
