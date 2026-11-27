import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createAuthentication } from '../../authentication/index.js';
import { createPaymentManagement } from '../../payment-management/index.js';
import { createResidentManagement } from '../../resident-management/index.js';
import { createRoomManagement } from '../../room-management/index.js';
import { createApplication } from '../../server-entry.js';
import { createReportExport } from '../index.js';

const WARDEN_EMAIL = 'warden@example.test';
const WARDEN_PASSWORD = 'correct-demo-password';
const SESSION_SECRET = 'test-session-secret-with-at-least-32-bytes';
const EXPORT_DATE = Date.UTC(2026, 2, 15);

test('Authentication protects report export and the export leaves Payment Records unchanged', async (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'hostel-warden-report-'));
  const databasePath = path.join(directory, 'report.sqlite');
  const authentication = createAuthentication({
    databasePath,
    sessionSecret: SESSION_SECRET,
    initialWarden: { email: WARDEN_EMAIL, password: WARDEN_PASSWORD },
    sendResetEmail: async () => {},
  });
  let roomManagement;
  const residentManagement = createResidentManagement({
    databasePath,
    roomManagement: {
      getRoomCapacity(roomId) {
        return roomManagement.getRoomCapacity(roomId);
      },
    },
  });
  roomManagement = createRoomManagement({ databasePath, residentManagement });
  const paymentManagement = createPaymentManagement({
    databasePath,
    residentManagement,
    now: () => EXPORT_DATE,
  });
  const calls = [];
  const reportExport = createReportExport({
    residentManagement: {
      listResidents() {
        calls.push('listResidents');
        return residentManagement.listResidents();
      },
    },
    roomManagement: {
      getRoomNumber(roomId) {
        calls.push(`getRoomNumber:${roomId}`);
        return roomManagement.getRoomNumber(roomId);
      },
    },
    paymentManagement: {
      getDashboardSummary(month) {
        calls.push(`getDashboardSummary:${month}`);
        return paymentManagement.getDashboardSummary(month);
      },
    },
    now: () => EXPORT_DATE,
  });
  const server = createApplication(authentication, {
    residentManagement,
    roomManagement,
    paymentManagement,
    reportExport,
    serveFrontend: false,
  }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    paymentManagement.close();
    roomManagement.close();
    residentManagement.close();
    authentication.close();
    await new Promise((resolve) => setTimeout(resolve, 50));
    rmSync(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });

  assert.equal((await fetch(`${baseUrl}/api/reports/rent-collection/2026-03`)).status, 401);
  assert.deepEqual(calls, []);

  const signIn = await fetch(`${baseUrl}/api/auth/sign-in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: WARDEN_EMAIL, password: WARDEN_PASSWORD }),
  });
  assert.equal(signIn.status, 200);
  const cookie = signIn.headers.get('set-cookie').split(';', 1)[0];
  const headers = { Cookie: cookie };
  const invalidMonth = await fetch(`${baseUrl}/api/reports/rent-collection/2026-13`, { headers });
  assert.equal(invalidMonth.status, 400);
  assert.deepEqual(calls, []);

  const createRoom = await fetch(`${baseUrl}/api/rooms`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ roomId: '101', floor: 'Ground', capacity: 4 }),
  });
  assert.equal(createRoom.status, 201);
  const createResident = await fetch(`${baseUrl}/api/residents`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      residentId: 'R-100',
      fullName: 'Synthetic Report Resident',
      joinDate: '2026-01-15',
      securityDeposit: 25000,
      roomId: '101',
    }),
  });
  assert.equal(createResident.status, 201);
  const initializeMonth = await fetch(`${baseUrl}/api/payments/2026-03/initialize`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ rentAmounts: [{ residentId: 'R-100', rentAmount: 30000 }] }),
  });
  assert.equal(initializeMonth.status, 200);

  const paymentRecordsBefore = await (await fetch(`${baseUrl}/api/payments/2026-03`, { headers })).json();
  const download = await fetch(`${baseUrl}/api/reports/rent-collection/2026-03`, { headers });
  assert.equal(download.status, 200);
  assert.equal(download.headers.get('content-type'), 'text/csv; charset=utf-8');
  assert.equal(
    download.headers.get('content-disposition'),
    'attachment; filename="hostel-rent-collection-2026-03.csv"',
  );
  const fileBytes = Buffer.from(await download.arrayBuffer());
  assert.deepEqual([...fileBytes.subarray(0, 3)], [0xEF, 0xBB, 0xBF]);
  assert.match(fileBytes.toString('utf8'), /"R-100","101","30000","Unpaid","500"/);
  assert.match(fileBytes.toString('utf8'), /"Export date","2026-03-15"/);
  assert.match(fileBytes.toString('utf8'), /"Outstanding dues","30500"/);
  const paymentRecordsAfter = await (await fetch(`${baseUrl}/api/payments/2026-03`, { headers })).json();
  assert.deepEqual(paymentRecordsAfter, paymentRecordsBefore);
  assert.deepEqual(calls, [
    'getDashboardSummary:2026-03',
    'listResidents',
    'getRoomNumber:101',
  ]);
});
