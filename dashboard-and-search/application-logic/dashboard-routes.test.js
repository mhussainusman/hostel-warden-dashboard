import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createAuthentication } from '../../authentication/index.js';
import { createApplication } from '../../server-entry.js';
import { createDashboardAndSearch } from '../index.js';

const WARDEN_EMAIL = 'warden@example.test';
const WARDEN_PASSWORD = 'correct-demo-password';
const SESSION_SECRET = 'test-session-secret-with-at-least-32-bytes';

test('Authentication protects the selected-month dashboard and invalid months return 400 after sign-in', async (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'hostel-warden-dashboard-http-'));
  const databasePath = path.join(directory, 'authentication.sqlite');
  const authentication = createAuthentication({
    databasePath,
    sessionSecret: SESSION_SECRET,
    initialWarden: { email: WARDEN_EMAIL, password: WARDEN_PASSWORD },
    sendResetEmail: async () => {},
  });
  const calls = [];
  const dashboardAndSearch = createDashboardAndSearch({
    residentManagement: {
      getResidentById() {
        return null;
      },
      listResidents() {
        calls.push('listResidents');
        return [];
      },
      getDashboardSummary() {
        calls.push('residentSummary');
        return { activeResidentCount: 0, activeResidents: [] };
      },
    },
    paymentManagement: {
      getResidentTimelineData() {
        return null;
      },
      getDashboardSummary(month) {
        calls.push(`paymentSummary:${month}`);
        return { month, collectedRent: 0, outstandingDues: 0, records: [] };
      },
    },
    roomManagement: {
      getDashboardRoomSummary() {
        calls.push('roomSummary');
        return { occupiedRoomCount: 0, vacantRoomCount: 0 };
      },
    },
  });
  const server = createApplication(authentication, {
    dashboardAndSearch,
    serveFrontend: false,
  }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    authentication.close();
    await new Promise((resolve) => setTimeout(resolve, 50));
    rmSync(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });

  assert.equal((await fetch(`${baseUrl}/api/dashboard/2026-03`)).status, 401);
  assert.equal((await fetch(`${baseUrl}/api/dashboard/2026-13`)).status, 401);
  assert.deepEqual(calls, []);

  const signIn = await fetch(`${baseUrl}/api/auth/sign-in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: WARDEN_EMAIL, password: WARDEN_PASSWORD }),
  });
  assert.equal(signIn.status, 200);
  const cookie = signIn.headers.get('set-cookie').split(';', 1)[0];

  const response = await fetch(`${baseUrl}/api/dashboard/2026-03`, {
    headers: { Cookie: cookie },
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    month: '2026-03',
    metrics: {
      collectedRent: 0,
      outstandingDues: 0,
      activeResidentCount: 0,
      occupiedRoomCount: 0,
      vacantRoomCount: 0,
    },
    residentLists: { collectedRent: [], outstandingDues: [], activeResidents: [] },
  });

  const invalidMonth = await fetch(`${baseUrl}/api/dashboard/2026-13`, {
    headers: { Cookie: cookie },
  });
  assert.equal(invalidMonth.status, 400);
  assert.deepEqual(calls, [
    'listResidents',
    'residentSummary',
    'paymentSummary:2026-03',
    'roomSummary',
  ]);
});
