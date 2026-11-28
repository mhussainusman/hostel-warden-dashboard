import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import {
  isAccountLocked,
  isResetTokenExpired,
  nextFailedPasswordAttempts,
  RESET_TOKEN_LIFETIME_MS,
} from '../business-rules/authentication-rules.js';

function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

function hashResetToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

// NFR-05: Authentication use cases for sign-in and email-based password reset.
export function createAuthenticationService({
  repository,
  initialWarden,
  sendResetEmail,
  now = Date.now,
  makeResetToken = () => randomBytes(32).toString('base64url'),
}) {
  const seededAccount = repository.getWardenAccount();
  if (!seededAccount) {
    const email = normalizeEmail(initialWarden?.email);
    const password = initialWarden?.password;
    if (!email || typeof password !== 'string' || password.length === 0) {
      throw new Error('Set WARDEN_EMAIL and WARDEN_INITIAL_PASSWORD in the local .env file to create the first Warden account.');
    }
    if (Buffer.byteLength(password, 'utf8') > 72) {
      throw new Error('WARDEN_INITIAL_PASSWORD must be at most 72 UTF-8 bytes for bcrypt.');
    }
    repository.createWarden({
      email,
      passwordHash: bcrypt.hashSync(password, 12),
    });
  }

  async function attemptSignIn(emailInput, password) {
    const attemptedAt = now();
    const email = normalizeEmail(emailInput);
    const warden = repository.getWarden(email);
    if (!warden) {
      repository.recordFailedSignIn({
        attemptedAt,
        failedPasswordAttempts: null,
      });
      return false;
    }

    if (isAccountLocked(warden.failed_password_attempts)) {
      repository.recordFailedSignIn({
        attemptedAt,
        failedPasswordAttempts: warden.failed_password_attempts,
      });
      return false;
    }

    const validPassword = typeof password === 'string'
      && Buffer.byteLength(password, 'utf8') <= 72
      && await bcrypt.compare(password, warden.password_hash);
    if (!validPassword) {
      repository.recordFailedSignIn({
        attemptedAt,
        failedPasswordAttempts: nextFailedPasswordAttempts(warden.failed_password_attempts),
      });
      return false;
    }

    repository.recordSuccessfulSignIn(attemptedAt);
    return true;
  }

  // NFR-05: Attempts are checked one at a time so parallel guesses cannot share a failed-attempt count.
  let previousSignIn = Promise.resolve();

  return {
    signIn(emailInput, password) {
      const attempt = previousSignIn.then(() => attemptSignIn(emailInput, password));
      previousSignIn = attempt.catch(() => {});
      return attempt;
    },

    async requestPasswordReset(emailInput) {
      const email = normalizeEmail(emailInput);
      const warden = repository.getWarden(email);
      if (!warden) {
        return;
      }
      if (typeof sendResetEmail !== 'function') {
        throw new Error('Password reset email delivery is not configured.');
      }

      const token = makeResetToken();
      const tokenHash = hashResetToken(token);
      const expiresAt = now() + RESET_TOKEN_LIFETIME_MS;
      repository.savePasswordReset({ tokenHash, expiresAt });
      try {
        await sendResetEmail({ email: warden.email, token });
      } catch (error) {
        repository.removeResetToken(tokenHash);
        throw new Error('Password reset email could not be sent. Check the local SMTP settings and try again.', { cause: error });
      }
    },

    async resetPassword(token, newPassword) {
      if (typeof token !== 'string' || token.length === 0
        || typeof newPassword !== 'string' || newPassword.length === 0
        || Buffer.byteLength(newPassword, 'utf8') > 72) {
        return false;
      }

      const tokenHash = hashResetToken(token);
      const reset = repository.getResetToken(tokenHash);
      if (!reset || isResetTokenExpired(reset.expires_at, now())) {
        if (reset) {
          repository.removeResetToken(tokenHash);
        }
        return false;
      }

      const passwordHash = await bcrypt.hash(newPassword, 12);
      return repository.replacePasswordFromReset({
        tokenHash,
        now: now(),
        passwordHash,
      });
    },
  };
}
