import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import test from 'node:test';
import { createAuthentication } from '../../authentication/index.js';
import { createResidentManagement } from '../../resident-management/index.js';
import { createApplication } from '../../server-entry.js';
import { createVisitorLog } from '../index.js';
import { createVisitorRepository } from '../data-access/visitor-repository.js';
import { createVisitorService } from './visitor-service.js';

const WARDEN_EMAIL = 'warden@example.test';
const WARDEN_PASSWORD = 'correct-demo-password';
const SESSION_SECRET = 'test-session-secret-with-at-least-32-bytes';
const ACTIVE_RESIDENT_ID = 'R-100';
const DEPARTED_RESIDENT_ID = 'R-OLD';
const CHECK_IN_TIMESTAMP = Date.UTC(2026, 10, 26, 12);

function createFixture(t, {
  residentStatuses = {
    [ACTIVE_RESIDENT_ID]: 'Active',
    [DEPARTED_RESIDENT_ID]: 'Departed',
  },
  now = () => CHECK_IN_TIMESTAMP,
} = {}) {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'hostel-warden-visitor-'));
  const databasePath = path.join(directory, 'visitors.sqlite');
  const repository = createVisitorRepository({ databasePath });
  let repositoryClosed = false;
  const closeRepository = () => {
    if (!repositoryClosed) {
      repository.close();
      repositoryClosed = true;
    }
  };
  const residentManagement = {
    getResidentById(residentId) {
      const status = residentStatuses[residentId];
      return status ? { residentId, status } : null;
    },
  };
  const service = createVisitorService({ repository, residentManagement, now });

  t.after(() => {
    closeRepository();
    rmSync(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });

  return { databasePath, directory, repository, closeRepository, residentManagement, service };
}

function validVisitor(overrides = {}) {
  return {
    visitorName: 'Synthetic Visitor',
    residentId: ACTIVE_RESIDENT_ID,
    purpose: 'Synthetic visit',
    ...overrides,
  };
}

async function invokePublicHandler(handler, request) {
  let statusCode = 200;
  let body;
  await handler(request, {
    status(code) {
      statusCode = code;
      return this;
    },
    json(value) {
      body = value;
      return this;
    },
  }, (error) => {
    throw error;
  });
  return { statusCode, body };
}

test('checks in an Active Resident visitor with an empty check-out and UTC timestamps', (t) => {
  const fixture = createFixture(t);
  const visitor = fixture.service.checkIn(validVisitor());

  assert.deepEqual(visitor, {
    visitorRecordId: 1,
    visitorName: 'Synthetic Visitor',
    residentId: ACTIVE_RESIDENT_ID,
    purpose: 'Synthetic visit',
    checkInTime: new Date(CHECK_IN_TIMESTAMP).toISOString(),
    checkOutTime: null,
  });
  assert.deepEqual(fixture.service.listActiveVisitors(), [visitor]);
  assert.deepEqual(
    fixture.repository.listActivity().map(({ visitor_record_id, action, recorded_at }) => [
      visitor_record_id,
      action,
      recorded_at,
    ]),
    [[1, 'Checked In', CHECK_IN_TIMESTAMP]],
  );
  assert.equal(fixture.repository.updateActivity, undefined);
  assert.equal(fixture.repository.deleteActivity, undefined);

  const database = new Database(fixture.databasePath);
  try {
    assert.deepEqual(
      database.pragma('table_info(visitor_records)').map(({ name }) => name),
      ['visitor_record_id', 'visitor_name', 'resident_id', 'purpose', 'check_in_time', 'check_out_time'],
    );
    assert.deepEqual(
      database.pragma('table_info(visitor_activity)').map(({ name, type }) => [name, type]),
      [
        ['activity_id', 'INTEGER'],
        ['visitor_record_id', 'INTEGER'],
        ['action', 'TEXT'],
        ['recorded_at', 'INTEGER'],
      ],
    );
    assert.equal(database.prepare('SELECT typeof(recorded_at) AS value FROM visitor_activity').get().value, 'integer');
  } finally {
    database.close();
  }
});

test('listing active visitors is read-only and leaves Visitor Records and activity unchanged', (t) => {
  const fixture = createFixture(t);
  fixture.service.checkIn(validVisitor());
  const recordsBefore = fixture.repository.listActiveVisitors();
  const activityBefore = fixture.repository.listActivity();

  assert.deepEqual(fixture.service.listActiveVisitors(), recordsBefore.map((row) => ({
    visitorRecordId: row.visitor_record_id,
    visitorName: row.visitor_name,
    residentId: row.resident_id,
    purpose: row.purpose,
    checkInTime: row.check_in_time,
    checkOutTime: row.check_out_time,
  })));
  assert.deepEqual(fixture.service.listActiveVisitors().length, 1);
  assert.deepEqual(fixture.repository.listActiveVisitors(), recordsBefore);
  assert.deepEqual(fixture.repository.listActivity(), activityBefore);
});

test('searches history by date and Resident ID, separates active records, and returns no results cleanly', (t) => {
  const fixture = createFixture(t, {
    residentStatuses: {
      [ACTIVE_RESIDENT_ID]: 'Active',
      [DEPARTED_RESIDENT_ID]: 'Departed',
      'R-101': 'Active',
    },
  });
  const first = fixture.service.checkIn(validVisitor());
  const second = fixture.service.checkIn(validVisitor({
    visitorName: 'Synthetic Checked Out Visitor',
    residentId: 'R-101',
  }));
  fixture.service.checkOut(first.visitorRecordId);

  assert.deepEqual(
    fixture.service.searchVisitorHistory({ residentId: 'R-100' }).map((record) => record.visitorRecordId),
    [first.visitorRecordId],
  );
  assert.deepEqual(
    fixture.service.searchVisitorHistory({ residentId: 'R-101' }).map((record) => record.visitorRecordId),
    [second.visitorRecordId],
  );
  assert.deepEqual(
    fixture.service.searchVisitorHistory({ date: '2026-11-26' }).map((record) => record.visitorRecordId),
    [second.visitorRecordId, first.visitorRecordId],
  );
  assert.deepEqual(fixture.service.searchVisitorHistory({ residentId: 'R-NONE' }), []);
  assert.deepEqual(fixture.service.searchVisitorHistory({ date: '2026-11-25' }), []);

  const record = fixture.service.searchVisitorHistory({ residentId: 'R-100' })[0];
  assert.equal(record.visitorName, 'Synthetic Visitor');
  assert.equal(record.residentId, 'R-100');
  assert.equal(record.purpose, 'Synthetic visit');
  assert.ok(record.checkInTime);
  assert.ok(record.checkOutTime);
});

test('rejects malformed, missing, and combined Visitor history filters', (t) => {
  const fixture = createFixture(t);

  for (const filters of [
    null,
    {},
    { date: '2026-2-01' },
    { date: '2026-02-30' },
    { residentId: '  ' },
    { date: '2026-11-26', residentId: 'R-100' },
    { visitorName: 'Synthetic Visitor' },
  ]) {
    assert.throws(
      () => fixture.service.searchVisitorHistory(filters),
      (error) => error.status === 400,
    );
  }
  assert.deepEqual(fixture.service.listActiveVisitors(), []);
});

test('refuses unknown and Departed Resident IDs without saving a Visitor Record or activity', (t) => {
  const fixture = createFixture(t);

  assert.throws(
    () => fixture.service.checkIn(validVisitor({ residentId: 'R-MISSING' })),
    (error) => error.status === 400 && /Resident ID was not found/.test(error.message),
  );
  assert.throws(
    () => fixture.service.checkIn(validVisitor({ residentId: DEPARTED_RESIDENT_ID })),
    (error) => error.status === 400 && /Departed Resident/.test(error.message),
  );
  assert.deepEqual(fixture.service.listActiveVisitors(), []);
  assert.deepEqual(fixture.repository.listActivity(), []);
});

test('rejects duplicate active visits for the same visitor name and Resident ID only', (t) => {
  const fixture = createFixture(t, {
    residentStatuses: {
      [ACTIVE_RESIDENT_ID]: 'Active',
      'R-101': 'Active',
    },
  });
  fixture.service.checkIn(validVisitor());

  assert.throws(
    () => fixture.service.checkIn(validVisitor({ visitorName: '  Synthetic Visitor  ' })),
    (error) => error.status === 409 && /already has an active visit/.test(error.message),
  );
  const otherResidentVisit = fixture.service.checkIn(validVisitor({ residentId: 'R-101' }));
  assert.equal(otherResidentVisit.residentId, 'R-101');
  assert.equal(fixture.service.listActiveVisitors().length, 2);
  assert.equal(fixture.repository.listActivity().length, 2);
});

test('checks out a Visitor Record and allows the same visitor to check in again after checkout', (t) => {
  let timestamp = CHECK_IN_TIMESTAMP;
  const fixture = createFixture(t, { now: () => timestamp });
  const checkedIn = fixture.service.checkIn(validVisitor());
  assert.equal(checkedIn.checkOutTime, null);

  timestamp += 60_000;
  const checkedOut = fixture.service.checkOut(checkedIn.visitorRecordId);
  assert.equal(checkedOut.checkOutTime, new Date(timestamp).toISOString());
  assert.deepEqual(fixture.service.listActiveVisitors(), []);
  assert.deepEqual(
    fixture.repository.listActivity().map(({ action, recorded_at }) => [action, recorded_at]),
    [['Checked In', CHECK_IN_TIMESTAMP], ['Checked Out', timestamp]],
  );

  const nextVisit = fixture.service.checkIn(validVisitor());
  assert.equal(nextVisit.visitorRecordId, 2);
  assert.equal(nextVisit.checkOutTime, null);
});

test('rejects checkout before check-in and leaves the existing visit active', (t) => {
  let timestamp = CHECK_IN_TIMESTAMP;
  const fixture = createFixture(t, { now: () => timestamp });
  const visitor = fixture.service.checkIn(validVisitor());
  timestamp -= 1;

  assert.throws(
    () => fixture.service.checkOut(visitor.visitorRecordId),
    (error) => error.status === 400 && /cannot be earlier than check-in/.test(error.message),
  );
  assert.equal(fixture.repository.getVisitorRecord(visitor.visitorRecordId).check_out_time, null);
  assert.equal(fixture.service.listActiveVisitors().length, 1);
  assert.equal(fixture.repository.listActivity().length, 1);
});

test('rejects invalid check-in fields, unsupported data, and invalid or missing checkout records', (t) => {
  const fixture = createFixture(t);

  for (const data of [
    null,
    {},
    validVisitor({ visitorName: '  ' }),
    validVisitor({ residentId: '' }),
    validVisitor({ purpose: null }),
    { ...validVisitor(), checkInTime: new Date(CHECK_IN_TIMESTAMP).toISOString() },
  ]) {
    assert.throws(
      () => fixture.service.checkIn(data),
      (error) => error.status === 400,
    );
  }
  assert.throws(
    () => fixture.service.checkOut('not-a-record-id'),
    (error) => error.status === 400 && /valid Visitor Record/.test(error.message),
  );
  assert.throws(
    () => fixture.service.checkOut('999'),
    (error) => error.status === 404 && /Visitor Record not found/.test(error.message),
  );
  assert.throws(
    () => fixture.service.checkOut('1', { checkOutTime: new Date(CHECK_IN_TIMESTAMP).toISOString() }),
    (error) => error.status === 400 && /does not accept additional fields/.test(error.message),
  );
  assert.deepEqual(fixture.service.listActiveVisitors(), []);
  assert.deepEqual(fixture.repository.listActivity(), []);
});

test('rolls back check-in and checkout when the Visitor activity write fails', (t) => {
  const checkInFixture = createFixture(t);
  const checkInDatabase = new Database(checkInFixture.databasePath);
  checkInDatabase.exec(`
    CREATE TRIGGER reject_visitor_activity
    BEFORE INSERT ON visitor_activity
    BEGIN
      SELECT RAISE(ABORT, 'visitor activity failure');
    END;
  `);
  checkInDatabase.close();

  assert.throws(
    () => checkInFixture.service.checkIn(validVisitor()),
    /visitor activity failure/,
  );
  assert.deepEqual(checkInFixture.service.listActiveVisitors(), []);
  assert.deepEqual(checkInFixture.repository.listActivity(), []);

  const checkOutFixture = createFixture(t);
  const visitor = checkOutFixture.service.checkIn(validVisitor());
  const checkOutDatabase = new Database(checkOutFixture.databasePath);
  checkOutDatabase.exec(`
    CREATE TRIGGER reject_visitor_activity
    BEFORE INSERT ON visitor_activity
    WHEN NEW.action = 'Checked Out'
    BEGIN
      SELECT RAISE(ABORT, 'visitor activity failure');
    END;
  `);
  checkOutDatabase.close();

  assert.throws(
    () => checkOutFixture.service.checkOut(visitor.visitorRecordId),
    /visitor activity failure/,
  );
  assert.equal(checkOutFixture.repository.getVisitorRecord(visitor.visitorRecordId).check_out_time, null);
  assert.equal(checkOutFixture.repository.listActivity().length, 1);
});

test('creates approved tables idempotently and keeps existing Visitor data on reopen', (t) => {
  const fixture = createFixture(t);
  const visitor = fixture.service.checkIn(validVisitor());
  fixture.closeRepository();

  const reopenedRepository = createVisitorRepository({ databasePath: fixture.databasePath });
  try {
    assert.deepEqual(reopenedRepository.listActiveVisitors(), [{
      visitor_record_id: visitor.visitorRecordId,
      visitor_name: visitor.visitorName,
      resident_id: visitor.residentId,
      purpose: visitor.purpose,
      check_in_time: visitor.checkInTime,
      check_out_time: null,
    }]);
    assert.equal(reopenedRepository.listActivity().length, 1);
  } finally {
    reopenedRepository.close();
  }
});

test('Visitor Log uses Resident Management for lookup and does not write Resident data', async (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'hostel-warden-visitor-ownership-'));
  const databasePath = path.join(directory, 'ownership.sqlite');
  const residentManagement = createResidentManagement({
    databasePath,
    roomManagement: { getRoomCapacity: () => null },
    now: () => CHECK_IN_TIMESTAMP,
  });
  const residentDatabase = new Database(databasePath);
  const visitorRepository = createVisitorRepository({ databasePath });
  const service = createVisitorService({
    repository: visitorRepository,
    residentManagement,
    now: () => CHECK_IN_TIMESTAMP,
  });
  const createdResident = await invokePublicHandler(residentManagement.createResident, {
    body: {
      residentId: ACTIVE_RESIDENT_ID,
      fullName: 'Synthetic Active Resident',
      joinDate: '2026-01-01',
      securityDeposit: 0,
    },
  });
  assert.equal(createdResident.statusCode, 201);
  const residentBefore = residentManagement.getResidentById(ACTIVE_RESIDENT_ID);
  const residentsBefore = residentDatabase.prepare('SELECT * FROM residents ORDER BY resident_id').all();
  const activityBefore = residentDatabase.prepare('SELECT * FROM resident_activity ORDER BY activity_id').all();

  t.after(() => {
    visitorRepository.close();
    residentDatabase.close();
    residentManagement.close();
    rmSync(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });

  const visitor = service.checkIn(validVisitor());
  assert.equal(service.checkOut(visitor.visitorRecordId).visitorRecordId, visitor.visitorRecordId);
  assert.deepEqual(residentManagement.getResidentById(ACTIVE_RESIDENT_ID), residentBefore);
  assert.deepEqual(residentDatabase.prepare('SELECT * FROM residents ORDER BY resident_id').all(), residentsBefore);
  assert.deepEqual(
    residentDatabase.prepare('SELECT * FROM resident_activity ORDER BY activity_id').all(),
    activityBefore,
  );
  assert.equal(visitorRepository.listActivity().length, 2);
});

test('protects Visitor Log routes with Authentication and uses only authenticated API calls in the screen', async (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'hostel-warden-visitor-http-'));
  const databasePath = path.join(directory, 'visitor-http.sqlite');
  const authentication = createAuthentication({
    databasePath,
    sessionSecret: SESSION_SECRET,
    initialWarden: { email: WARDEN_EMAIL, password: WARDEN_PASSWORD },
    sendResetEmail: async () => {},
  });
  const visitorLog = createVisitorLog({
    databasePath,
    residentManagement: {
      getResidentById(residentId) {
        return residentId === ACTIVE_RESIDENT_ID
          ? { residentId, status: 'Active' }
          : null;
      },
    },
    now: () => CHECK_IN_TIMESTAMP,
  });
  const server = createApplication(authentication, {
    visitorLog,
    serveFrontend: false,
  }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    visitorLog.close();
    authentication.close();
    await new Promise((resolve) => setTimeout(resolve, 50));
    rmSync(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });

  assert.equal((await fetch(`${baseUrl}/api/visitors/active`)).status, 401);
  assert.equal((await fetch(`${baseUrl}/api/visitors/history?residentId=R-100`)).status, 401);
  assert.equal((await fetch(`${baseUrl}/api/visitors`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(validVisitor()),
  })).status, 401);

  const signIn = await fetch(`${baseUrl}/api/auth/sign-in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: WARDEN_EMAIL, password: WARDEN_PASSWORD }),
  });
  assert.equal(signIn.status, 200);
  const cookie = signIn.headers.get('set-cookie').split(';', 1)[0];
  const headers = { 'Content-Type': 'application/json', Cookie: cookie };

  const checkIn = await fetch(`${baseUrl}/api/visitors`, {
    method: 'POST',
    headers,
    body: JSON.stringify(validVisitor()),
  });
  assert.equal(checkIn.status, 201);
  const visitor = await checkIn.json();
  assert.equal(visitor.checkOutTime, null);

  const active = await fetch(`${baseUrl}/api/visitors/active`, { headers });
  assert.equal(active.status, 200);
  assert.deepEqual(await active.json(), [visitor]);

  const historyByResident = await fetch(`${baseUrl}/api/visitors/history?residentId=${ACTIVE_RESIDENT_ID}`, { headers });
  assert.equal(historyByResident.status, 200);
  assert.deepEqual(await historyByResident.json(), [visitor]);
  const historyByDate = await fetch(`${baseUrl}/api/visitors/history?date=2026-11-26`, { headers });
  assert.equal(historyByDate.status, 200);
  assert.deepEqual(await historyByDate.json(), [visitor]);
  assert.equal((await fetch(`${baseUrl}/api/visitors/history`, { headers })).status, 400);
  assert.equal((await fetch(`${baseUrl}/api/visitors/history?date=2026-2-01`, { headers })).status, 400);

  const checkOut = await fetch(`${baseUrl}/api/visitors/${visitor.visitorRecordId}/checkout`, {
    method: 'POST',
    headers,
    body: JSON.stringify({}),
  });
  assert.equal(checkOut.status, 200);
  assert.equal((await checkOut.json()).checkOutTime, new Date(CHECK_IN_TIMESTAMP).toISOString());

  const screen = readFileSync(new URL('../screens/VisitorLogApp.jsx', import.meta.url), 'utf8');
  assert.match(screen, /fetch\(url/);
  assert.match(screen, /requestJson\('\/api\/visitors\/active'\)/);
  assert.match(screen, /\/api\/visitors\/history/);
  assert.match(screen, /body: JSON\.stringify\(\{ visitorName, residentId, purpose \}\)/);
  assert.match(screen, /toLocaleString\(\)/);
  assert.doesNotMatch(screen, /visitor-service|visitor-repository|database-connection/);
  const checkInStart = screen.indexOf('async function checkIn');
  const checkOutStart = screen.indexOf('async function checkOut');
  const checkInHandler = screen.slice(checkInStart, checkOutStart);
  const failedCheckIn = checkInHandler.slice(checkInHandler.indexOf('} catch (error) {'));
  assert.match(checkInHandler, /setVisitorName\(''\)/);
  assert.match(failedCheckIn, /setErrorMessage\(error\.message\)/);
  assert.doesNotMatch(failedCheckIn, /setVisitorName\(''\)|setResidentId\(''\)|setPurpose\(''\)/);
});
