// NFR-05: Authentication lockout and password-reset rules.
export const MAX_FAILED_PASSWORD_ATTEMPTS = 5;
export const RESET_TOKEN_LIFETIME_MS = 30 * 60 * 1000;

export function isAccountLocked(failedPasswordAttempts) {
  return failedPasswordAttempts >= MAX_FAILED_PASSWORD_ATTEMPTS;
}

export function nextFailedPasswordAttempts(failedPasswordAttempts) {
  return Math.min(failedPasswordAttempts + 1, MAX_FAILED_PASSWORD_ATTEMPTS);
}

export function isResetTokenExpired(expiresAt, now) {
  return expiresAt <= now;
}
