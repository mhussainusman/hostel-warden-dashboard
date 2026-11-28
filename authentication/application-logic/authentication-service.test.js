import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import bcrypt from 'bcryptjs';
import { createServer as createViteServer } from 'vite';
import { createAuthenticationService } from './authentication-service.js';
import { createAuthenticationRepository } from '../data-access/authentication-repository.js';
import { createAuthentication } from '../index.js';
import { createApplication } from '../../server-entry.js';

const WARDEN_EMAIL = 'warden@example.test';
const WARDEN_PASSWORD = 'correct-demo-password';
const SESSION_SECRET = 'test-session-secret-with-at-least-32-bytes';

function createFixture(t, { cleanupDatabase = true } = {}) {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'hostel-warden-auth-'));
  const databasePath = path.join(directory, 'auth.sqlite');
  const repository = createAuthenticationRepository({ databasePath });
  let closed = false;
  const close = () => {
    if (!closed) {
      repository.close();
      closed = true;
    }
  };
  if (cleanupDatabase) {
    t.after(async () => {
      close();
      await new Promise((resolve) => setTimeout(resolve, 50));
      rmSync(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    });
  }

  let currentTime = 1_800_000_000_000;
  const sentResetEmails = [];
  const service = createAuthenticationService({
    repository,
    initialWarden: { email: WARDEN_EMAIL, password: WARDEN_PASSWORD },
    sendResetEmail: async (message) => sentResetEmails.push(message),
    now: () => currentTime,
    makeResetToken: () => 'one-time-reset-token',
  });

  return {
    databasePath,
    repository,
    service,
    sentResetEmails,
    setTime(value) {
      currentTime = value;
    },
    close,
    directory,
  };
}

test('stores only a bcrypt password hash and verifies the seeded Warden', async (t) => {
  const fixture = createFixture(t);
  const account = fixture.repository.getWardenAccount();

  assert.notEqual(account.password_hash, WARDEN_PASSWORD);
  assert.match(account.password_hash, /^\$2[aby]\$12\$/);
  assert.equal(await bcrypt.compare(WARDEN_PASSWORD, account.password_hash), true);
  assert.equal(await fixture.service.signIn(WARDEN_EMAIL, WARDEN_PASSWORD), true);
  assert.deepEqual(fixture.repository.listSignInActivity(), [
    { attempted_at: 1_800_000_000_000, succeeded: 1 },
  ]);
  fixture.close();
});

test('locks after five consecutive failures and records every attempt', async (t) => {
  const fixture = createFixture(t);

  for (let attempt = 0; attempt < 5; attempt += 1) {
    assert.equal(await fixture.service.signIn(WARDEN_EMAIL, 'wrong-password'), false);
  }
  assert.equal(fixture.repository.getWardenAccount().failed_password_attempts, 5);
  assert.equal(await fixture.service.signIn(WARDEN_EMAIL, WARDEN_PASSWORD), false);
  assert.deepEqual(fixture.repository.listSignInActivity().map(({ succeeded }) => succeeded), [0, 0, 0, 0, 0, 0]);

  fixture.close();
});

test('records malformed sign-in attempts without storing submitted values', async (t) => {
  const fixture = createFixture(t);

  assert.equal(await fixture.service.signIn(undefined, undefined), false);
  assert.deepEqual(fixture.repository.listSignInActivity(), [
    { attempted_at: 1_800_000_000_000, succeeded: 0 },
  ]);
  assert.equal(fixture.repository.getWardenAccount().failed_password_attempts, 0);

  fixture.close();
});

test('reset token is stored as a digest, expires, and cannot be reused', async (t) => {
  const fixture = createFixture(t);
  const tokenHash = createHash('sha256').update('one-time-reset-token').digest('hex');
  await fixture.service.requestPasswordReset(WARDEN_EMAIL);

  assert.equal(fixture.sentResetEmails.length, 1);
  assert.equal(fixture.sentResetEmails[0].token, 'one-time-reset-token');
  assert.equal(fixture.repository.getResetToken(tokenHash).expires_at, 1_800_001_800_000);
  assert.equal(fixture.repository.getResetToken('one-time-reset-token'), undefined);

  assert.equal(await fixture.service.resetPassword('one-time-reset-token', 'new-demo-password'), true);
  assert.equal(await fixture.service.resetPassword('one-time-reset-token', 'another-password'), false);
  assert.equal(fixture.repository.getWardenAccount().failed_password_attempts, 0);
  assert.equal(await fixture.service.signIn(WARDEN_EMAIL, 'new-demo-password'), true);

  await fixture.service.requestPasswordReset(WARDEN_EMAIL);
  fixture.setTime(1_800_001_800_001);
  assert.equal(await fixture.service.resetPassword('one-time-reset-token', 'expired-password'), false);
  assert.equal(await fixture.service.signIn(WARDEN_EMAIL, 'new-demo-password'), true);

  fixture.close();
});

test('unauthenticated API requests are blocked and SQLite sessions survive server recreation', async (t) => {
  const fixture = createFixture(t, { cleanupDatabase: false });
  let authentication = createAuthentication({
    databasePath: fixture.databasePath,
    sessionSecret: SESSION_SECRET,
    initialWarden: { email: WARDEN_EMAIL, password: WARDEN_PASSWORD },
    sendResetEmail: async () => {},
  });

  async function startApplication(auth) {
    const app = createApplication(auth, { serveFrontend: false });
    const server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const address = server.address();
    return { server, baseUrl: `http://127.0.0.1:${address.port}` };
  }

  async function stopApplication(server, auth) {
    server.closeAllConnections();
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    auth.close();
  }

  let running = await startApplication(authentication);
  t.after(async () => {
    if (running) {
      await stopApplication(running.server, authentication);
      running = null;
    }
    fixture.close();
    await new Promise((resolve) => setTimeout(resolve, 50));
    rmSync(fixture.directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });

  const unauthorized = await fetch(`${running.baseUrl}/api/private`);
  assert.equal(unauthorized.status, 401);
  const signedIn = await fetch(`${running.baseUrl}/api/auth/sign-in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: WARDEN_EMAIL, password: WARDEN_PASSWORD }),
  });
  assert.equal(signedIn.status, 200);
  const cookie = signedIn.headers.get('set-cookie').split(';', 1)[0];

  await stopApplication(running.server, authentication);
  running = null;
  authentication = createAuthentication({
    databasePath: fixture.databasePath,
    sessionSecret: SESSION_SECRET,
    sendResetEmail: async () => {},
  });
  running = await startApplication(authentication);

  const persistedSession = await fetch(`${running.baseUrl}/api/private`, {
    headers: { Cookie: cookie },
  });
  assert.equal(persistedSession.status, 404);

  const signedOut = await fetch(`${running.baseUrl}/api/auth/sign-out`, {
    method: 'POST',
    headers: { Cookie: cookie },
  });
  assert.equal(signedOut.status, 204);
  const afterSignOut = await fetch(`${running.baseUrl}/api/private`, {
    headers: { Cookie: cookie },
  });
  assert.equal(afterSignOut.status, 401);
});

test('development root serves Vite-transformed React HTML with HMR', async (t) => {
  const passThrough = (request, response, next) => next();
  const authentication = {
    sessionMiddleware: passThrough,
    getSignInStatus: passThrough,
    signIn: passThrough,
    requestPasswordReset: passThrough,
    resetPassword: passThrough,
    requireAuthenticated: passThrough,
    signOut: passThrough,
  };
  let vite;
  let server;
  t.after(async () => {
    if (server?.listening) {
      server.closeAllConnections();
      await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
    }
    await vite?.close();
  });

  vite = await createViteServer({
    configFile: path.resolve('vite.config.js'),
    server: { middlewareMode: true, host: '127.0.0.1' },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  server = createApplication(authentication, { vite }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));

  const response = await fetch(`http://127.0.0.1:${server.address().port}/`);
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/html/);
  assert.match(html, /\/@vite\/client/);
  assert.match(html, /\/@react-refresh/);
  assert.match(html, /\/client-entry\.jsx/);
});

test('parallel wrong passwords cannot bypass the five-attempt lock', async (t) => {
  const fixture = createFixture(t);

  const attempts = Array.from({ length: 8 }, () => fixture.service.signIn(WARDEN_EMAIL, 'wrong-password'));
  attempts.push(fixture.service.signIn(WARDEN_EMAIL, WARDEN_PASSWORD));
  const results = await Promise.all(attempts);

  assert.equal(results.includes(true), false);
  assert.equal(fixture.repository.getWardenAccount().failed_password_attempts, 5);
  fixture.close();
});
