import { openDatabase } from '../../shared/database-connection.js';

// NFR-05, ADR-002: Authentication-only SQLite tables and persistence operations.
export function createAuthenticationRepository({ databasePath } = {}) {
  const database = openDatabase(databasePath);

  database.exec(`
    CREATE TABLE IF NOT EXISTS auth_warden_account (
      account_id INTEGER PRIMARY KEY CHECK (account_id = 1),
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      failed_password_attempts INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS auth_password_reset_tokens (
      token_hash TEXT PRIMARY KEY,
      expires_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS auth_sign_in_activity (
      activity_id INTEGER PRIMARY KEY,
      attempted_at INTEGER NOT NULL,
      succeeded INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS auth_sessions (
      sid TEXT PRIMARY KEY,
      session_data TEXT NOT NULL,
      expires_at INTEGER
    );
  `);

  const getWarden = database.prepare(`
    SELECT account_id, email, password_hash, failed_password_attempts
    FROM auth_warden_account
    WHERE email = ?
  `);
  const getWardenById = database.prepare(`
    SELECT account_id, email, password_hash, failed_password_attempts
    FROM auth_warden_account
    WHERE account_id = 1
  `);
  const insertWarden = database.prepare(`
    INSERT INTO auth_warden_account (account_id, email, password_hash)
    VALUES (1, ?, ?)
  `);
  const updateFailedAttempts = database.prepare(`
    UPDATE auth_warden_account
    SET failed_password_attempts = ?
    WHERE account_id = 1
  `);
  const resetPassword = database.prepare(`
    UPDATE auth_warden_account
    SET password_hash = ?, failed_password_attempts = 0
    WHERE account_id = 1
  `);
  const insertSignInActivity = database.prepare(`
    INSERT INTO auth_sign_in_activity (attempted_at, succeeded)
    VALUES (?, ?)
  `);
  const insertResetToken = database.prepare(`
    INSERT INTO auth_password_reset_tokens (token_hash, expires_at)
    VALUES (?, ?)
  `);
  const deleteResetToken = database.prepare(`
    DELETE FROM auth_password_reset_tokens
    WHERE token_hash = ?
  `);
  const deleteAllResetTokens = database.prepare(`
    DELETE FROM auth_password_reset_tokens
  `);
  const findResetToken = database.prepare(`
    SELECT token_hash, expires_at
    FROM auth_password_reset_tokens
    WHERE token_hash = ?
  `);

  const recordFailedSignIn = database.transaction(({ attemptedAt, failedPasswordAttempts }) => {
    if (failedPasswordAttempts !== null) {
      updateFailedAttempts.run(failedPasswordAttempts);
    }
    insertSignInActivity.run(attemptedAt, 0);
  });
  const recordSuccessfulSignIn = database.transaction((attemptedAt) => {
    updateFailedAttempts.run(0);
    insertSignInActivity.run(attemptedAt, 1);
  });
  const savePasswordReset = database.transaction(({ tokenHash, expiresAt }) => {
    deleteAllResetTokens.run();
    insertResetToken.run(tokenHash, expiresAt);
  });
  const replacePasswordFromReset = database.transaction(({ tokenHash, now, passwordHash }) => {
    const resetToken = findResetToken.get(tokenHash);
    if (!resetToken || resetToken.expires_at <= now) {
      deleteResetToken.run(tokenHash);
      return false;
    }

    resetPassword.run(passwordHash);
    deleteAllResetTokens.run();
    return true;
  });

  return {
    database,
    close() {
      database.close();
    },
    getWarden(email) {
      return getWarden.get(email);
    },
    getWardenAccount() {
      return getWardenById.get();
    },
    createWarden({ email, passwordHash }) {
      insertWarden.run(email, passwordHash);
    },
    recordFailedSignIn,
    recordSuccessfulSignIn,
    savePasswordReset,
    getResetToken(tokenHash) {
      return findResetToken.get(tokenHash);
    },
    removeResetToken(tokenHash) {
      deleteResetToken.run(tokenHash);
    },
    replacePasswordFromReset,
    listSignInActivity() {
      return database.prepare(`
        SELECT attempted_at, succeeded
        FROM auth_sign_in_activity
        ORDER BY activity_id
      `).all();
    },
  };
}
