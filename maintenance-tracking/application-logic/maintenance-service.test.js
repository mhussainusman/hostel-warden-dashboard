import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import test from 'node:test';
import { createAuthentication } from '../../authentication/index.js';
import { createApplication } from '../../server-entry.js';
import { createResidentManagement } from '../../resident-management/index.js';
import { createRoomManagement } from '../../room-management/index.js';
import { createMaintenanceRepository } from '../data-access/maintenance-repository.js';
import { createMaintenanceService } from './maintenance-service.js';
import { createMaintenanceTracking } from '../index.js';

const WARDEN_EMAIL = 'warden@example.test';
const WARDEN_PASSWORD = 'correct-demo-password';
const SESSION_SECRET = 'test-session-secret-with-at-least-32-bytes';

function createServiceFixture(t, { now = () => Date.UTC(2026, 10, 25) } = {}) {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'hostel-warden-maintenance-'));
  const databasePath = path.join(directory, 'maintenance.sqlite');
  const repository = createMaintenanceRepository({ databasePath });
  const roomChecks = [];
  const roomManagement = {
    getRoomCapacity(roomId) {
      roomChecks.push(roomId);
      return roomId === 'A-1' ? { roomId, capacity: 4 } : null;
    },
  };
  const service = createMaintenanceService({ repository, roomManagement, now });

  t.after(() => {
    repository.close();
    rmSync(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });

  return { databasePath, repository, roomChecks, service };
}

function validRecord(overrides = {}) {
  return {
    roomId: 'A-1',
    reportedIssue: 'Leaking tap',
    reportingDate: '2026-11-20',
    maintenanceStatus: 'Pending',
    resolutionDate: null,
    ...overrides,
  };
}

test('creates Room Maintenance Records only after confirming the Room exists', (t) => {
  const fixture = createServiceFixture(t);

  assert.throws(
    () => fixture.service.createRecord(validRecord({ roomId: 'missing' })),
    (error) => error.status === 400 && /Room ID was not found/.test(error.message),
  );
  assert.deepEqual(fixture.roomChecks, ['missing']);

  const created = fixture.service.createRecord(validRecord());
  assert.deepEqual(created, {
    maintenanceRecordId: 1,
    roomId: 'A-1',
    reportedIssue: 'Leaking tap',
    reportingDate: '2026-11-20',
    maintenanceStatus: 'Pending',
    resolutionDate: null,
  });
  assert.deepEqual(fixture.roomChecks, ['missing', 'A-1']);
  assert.deepEqual(
    fixture.repository.listActivity().map(({ action }) => action),
    ['Created with status Pending'],
  );
});

test('accepts only permitted statuses and enforces resolution-date bounds', (t) => {
  const fixture = createServiceFixture(t);

  assert.throws(
    () => fixture.service.createRecord(validRecord({ maintenanceStatus: 'Closed' })),
    (error) => error.status === 400 && /Maintenance Status/.test(error.message),
  );

  assert.throws(
    () => fixture.service.createRecord(validRecord({
      maintenanceStatus: 'Resolved',
      resolutionDate: null,
    })),
    (error) => error.status === 400 && /Resolution date/.test(error.message),
  );
  assert.throws(
    () => fixture.service.createRecord(validRecord({
      maintenanceStatus: 'Resolved',
      resolutionDate: '2026-11-19',
    })),
    (error) => error.status === 400 && /earlier than/.test(error.message),
  );
  assert.throws(
    () => fixture.service.createRecord(validRecord({
      maintenanceStatus: 'Resolved',
      resolutionDate: '2026-11-26',
    })),
    (error) => error.status === 400 && /future/.test(error.message),
  );

  const resolved = fixture.service.createRecord(validRecord({
    maintenanceStatus: 'Resolved',
    resolutionDate: '2026-11-25',
  }));
  assert.equal(resolved.maintenanceStatus, 'Resolved');
  assert.equal(resolved.resolutionDate, '2026-11-25');
});

test('reopening a Resolved record clears Resolution Date and retains activity', (t) => {
  const fixture = createServiceFixture(t);
  const resolved = fixture.service.createRecord(validRecord({
    maintenanceStatus: 'Resolved',
    resolutionDate: '2026-11-25',
  }));

  const reopened = fixture.service.updateStatus(resolved.maintenanceRecordId, {
    maintenanceStatus: 'In Progress',
  });
  assert.equal(reopened.maintenanceStatus, 'In Progress');
  assert.equal(reopened.resolutionDate, null);

  assert.deepEqual(
    fixture.repository.listActivity().map(({ action }) => action),
    ['Created and Resolved (2026-11-25)', 'Reopened to In Progress'],
  );
});

test('rolls back record creation and status activity writes when activity is invalid', (t) => {
  const fixture = createServiceFixture(t, { now: () => null });
  assert.throws(
    () => fixture.service.createRecord(validRecord()),
    (error) => error.code === 'SQLITE_CONSTRAINT_NOTNULL',
  );
  assert.equal(fixture.repository.listRecords().length, 0);
  assert.deepEqual(fixture.repository.listActivity(), []);

  let recordedAt = 1_800_000_000_000;
  const transactionFixture = createServiceFixture(t, { now: () => recordedAt });
  const created = transactionFixture.service.createRecord(validRecord());
  recordedAt = null;
  assert.throws(
    () => transactionFixture.service.updateStatus(created.maintenanceRecordId, {
      maintenanceStatus: 'In Progress',
    }),
    (error) => error.code === 'SQLITE_CONSTRAINT_NOTNULL',
  );
  assert.equal(
    transactionFixture.service.getRecord(created.maintenanceRecordId).maintenanceStatus,
    'Pending',
  );
  assert.deepEqual(
    transactionFixture.repository.listActivity().map(({ action }) => action),
    ['Created with status Pending'],
  );
});

test('uses only the approved Maintenance schema and does not expose Room or Resident writes', (t) => {
  const fixture = createServiceFixture(t);
  fixture.service.createRecord(validRecord());
  const database = new Database(fixture.databasePath);
  try {
    assert.deepEqual(
      database.pragma('table_info(maintenance_records)').map(({ name }) => name),
      ['maintenance_record_id', 'room_id', 'reported_issue', 'reporting_date', 'maintenance_status', 'resolution_date'],
    );
    assert.deepEqual(
      database.pragma('table_info(maintenance_activity)').map(({ name }) => name),
      ['activity_id', 'maintenance_record_id', 'action', 'recorded_at'],
    );
  } finally {
    database.close();
  }
  assert.equal(fixture.service.assignResident, undefined);
  assert.equal(fixture.service.updateRoomStatus, undefined);
  assert.equal(fixture.repository.updateActivity, undefined);
  assert.equal(fixture.repository.deleteActivity, undefined);
});

test('the Maintenance screen offers Resolution and In-Progress reopen actions only', () => {
  const screenSource = readFileSync(
    new URL('../screens/MaintenanceTrackingApp.jsx', import.meta.url),
    'utf8',
  );
  assert.match(screenSource, /updateStatus\(record,\s*['"]In Progress['"]\)/);
  assert.match(screenSource, /updateStatus\(record,\s*['"]Resolved['"]\)/);
  assert.doesNotMatch(screenSource, /Set Pending/);
});

test('Maintenance Tracking API is Authentication-first and supports create/status update', async (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'hostel-warden-maintenance-http-'));
  const databasePath = path.join(directory, 'maintenance-http.sqlite');
  const authentication = createAuthentication({
    databasePath,
    sessionSecret: SESSION_SECRET,
    initialWarden: { email: WARDEN_EMAIL, password: WARDEN_PASSWORD },
    sendResetEmail: async () => {},
  });
  let roomManagement;
  let residentManagement;
  const roomManagementInterface = {
    getRoomCapacity(roomId) {
      return roomManagement.getRoomCapacity(roomId);
    },
  };
  residentManagement = createResidentManagement({ databasePath, roomManagement: roomManagementInterface });
  roomManagement = createRoomManagement({ databasePath, residentManagement });
  const maintenanceTracking = createMaintenanceTracking({
    databasePath,
    roomManagement,
  });
  const server = createApplication(authentication, {
    residentManagement,
    roomManagement,
    maintenanceTracking,
    serveFrontend: false,
  }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    maintenanceTracking.close();
    roomManagement.close();
    residentManagement.close();
    authentication.close();
    await new Promise((resolve) => setTimeout(resolve, 50));
    rmSync(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });

  assert.equal((await fetch(`${baseUrl}/api/maintenance-records`)).status, 401);

  const signIn = await fetch(`${baseUrl}/api/auth/sign-in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: WARDEN_EMAIL, password: WARDEN_PASSWORD }),
  });
  assert.equal(signIn.status, 200);
  const cookie = signIn.headers.get('set-cookie').split(';', 1)[0];
  const headers = { 'Content-Type': 'application/json', Cookie: cookie };

  const roomCreate = await fetch(`${baseUrl}/api/rooms`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ roomId: 'A-1', floor: 'Ground' }),
  });
  assert.equal(roomCreate.status, 201);

  const unknown = await fetch(`${baseUrl}/api/maintenance-records`, {
    method: 'POST',
    headers,
    body: JSON.stringify(validRecord({ roomId: 'missing' })),
  });
  assert.equal(unknown.status, 400);

  const create = await fetch(`${baseUrl}/api/maintenance-records`, {
    method: 'POST',
    headers,
    body: JSON.stringify(validRecord()),
  });
  assert.equal(create.status, 201);
  const record = await create.json();

  const resolve = await fetch(
    `${baseUrl}/api/maintenance-records/${record.maintenanceRecordId}/status`,
    {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        maintenanceStatus: 'Resolved',
        resolutionDate: '2026-11-25',
      }),
    },
  );
  assert.equal(resolve.status, 200);
  assert.equal((await resolve.json()).resolutionDate, '2026-11-25');

  const reopen = await fetch(
    `${baseUrl}/api/maintenance-records/${record.maintenanceRecordId}/status`,
    {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ maintenanceStatus: 'In Progress' }),
    },
  );
  assert.equal(reopen.status, 200);
  assert.equal((await reopen.json()).resolutionDate, null);
});
