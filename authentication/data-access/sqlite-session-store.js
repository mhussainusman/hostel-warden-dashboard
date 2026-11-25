import session from 'express-session';

// NFR-05, ADR-002: Persistent Authentication-owned express-session storage.
export class SqliteSessionStore extends session.Store {
  constructor(database) {
    super();
    this.database = database;
    this.getStatement = database.prepare(`
      SELECT session_data, expires_at
      FROM auth_sessions
      WHERE sid = ?
    `);
    this.setStatement = database.prepare(`
      INSERT INTO auth_sessions (sid, session_data, expires_at)
      VALUES (?, ?, ?)
      ON CONFLICT(sid) DO UPDATE SET
        session_data = excluded.session_data,
        expires_at = excluded.expires_at
    `);
    this.deleteStatement = database.prepare('DELETE FROM auth_sessions WHERE sid = ?');
    this.touchStatement = database.prepare(`
      UPDATE auth_sessions
      SET expires_at = ?
      WHERE sid = ?
    `);
  }

  get(sessionId, callback) {
    try {
      const row = this.getStatement.get(sessionId);
      if (!row) {
        callback(null, null);
        return;
      }

      if (row.expires_at !== null && row.expires_at <= Date.now()) {
        this.deleteStatement.run(sessionId);
        callback(null, null);
        return;
      }

      callback(null, JSON.parse(row.session_data));
    } catch (error) {
      callback(error);
    }
  }

  set(sessionId, sessionData, callback = () => {}) {
    try {
      const expiresAt = sessionData.cookie?.expires
        ? Date.parse(sessionData.cookie.expires)
        : null;
      this.setStatement.run(sessionId, JSON.stringify(sessionData), expiresAt);
      callback(null);
    } catch (error) {
      callback(error);
    }
  }

  destroy(sessionId, callback = () => {}) {
    try {
      this.deleteStatement.run(sessionId);
      callback(null);
    } catch (error) {
      callback(error);
    }
  }

  touch(sessionId, sessionData, callback = () => {}) {
    try {
      const expiresAt = sessionData.cookie?.expires
        ? Date.parse(sessionData.cookie.expires)
        : null;
      this.touchStatement.run(expiresAt, sessionId);
      callback(null);
    } catch (error) {
      callback(error);
    }
  }
}
