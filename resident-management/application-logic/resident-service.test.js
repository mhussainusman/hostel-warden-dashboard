import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createAuthentication } from '../../authentication/index.js';
import { createApplication } from '../../server-entry.js';
import { createRoomManagement } from '../../room-management/index.js';
import { createResidentRepository } from '../data-access/resident-repository.js';
import { createResidentService } from './resident-service.js';
import { createResidentManagement } from '../index.js';

const WARDEN_EMAIL = 'warden@example.test';
const WARDEN_PASSWORD = 'correct-demo-password';
const SESSION_SECRET = 'test-session-secret-with-at-least-32-bytes';

function createServiceFixture(t, { now } = {}) {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'hostel-warden-resident-'));
  const databasePath = path.join(directory, 'residents.sqlite');
  const repository = createResidentRepository({ databasePath });
  const roomCapacities = new Map([['A-1', 4], ['A-2', 4]]);
  const roomChecks = [];
  const roomManagement = {
    getRoomCapacity(roomId) {
      roomChecks.push(roomId);
      const capacity = roomCapacities.get(roomId);
      return capacity === undefined ? null : { roomId, capacity };
    },
  };
  const service = createResidentService({ repository, roomManagement, now });

  t.after(() => {
    repository.close();
    rmSync(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });

  return { databasePath, directory, repository, roomChecks, service };
}

function validResident(overrides = {}) {
  return {
    residentId: 'R-100',
    fullName: 'Synthetic Resident',
    joinDate: '2026-01-15',
    securityDeposit: 25000,
    ...overrides,
  };
}

test('creates and finds a unique Active Resident by Resident ID', (t) => {
  const fixture = createServiceFixture(t, { now: () => 1_800_000_000_000 });

  const created = fixture.service.createResident(validResident());
  assert.deepEqual(created, {
    residentId: 'R-100',
    fullName: 'Synthetic Resident',
    roomId: null,
    joinDate: '2026-01-15',
    securityDeposit: 25000,
    status: 'Active',
  });
  assert.deepEqual(fixture.service.findResident('R-100'), created);
  assert.equal(fixture.service.findResident('missing'), null);
  assert.throws(
    () => fixture.service.createResident(validResident()),
    (error) => error.status === 409 && /already exists/.test(error.message),
  );
  assert.deepEqual(fixture.repository.listActivity().map(({ action }) => action), ['Created']);
});

test('supplies a read-only Active Resident count and list for the dashboard', (t) => {
  const fixture = createServiceFixture(t);
  fixture.service.createResident(validResident());
  fixture.service.createResident(validResident({
    residentId: 'R-200',
    fullName: 'Synthetic Departed Resident',
  }));
  fixture.service.markDeparted('R-200');
  const activityBefore = fixture.repository.listActivity();

  assert.deepEqual(fixture.service.getDashboardSummary(), {
    activeResidentCount: 1,
    activeResidents: [{
      residentId: 'R-100',
      fullName: 'Synthetic Resident',
      roomId: null,
      joinDate: '2026-01-15',
      securityDeposit: 25000,
      status: 'Active',
    }],
  });
  assert.deepEqual(fixture.repository.listActivity(), activityBefore);
});

test('updates Resident-owned fields and appends immutable activity records', (t) => {
  const fixture = createServiceFixture(t, { now: () => 1_800_000_000_001 });
  fixture.service.createResident(validResident());

  const updated = fixture.service.updateResident('R-100', {
    fullName: 'Updated Synthetic Resident',
    securityDeposit: 30000,
  });

  assert.deepEqual(updated, {
    residentId: 'R-100',
    fullName: 'Updated Synthetic Resident',
    roomId: null,
    joinDate: '2026-01-15',
    securityDeposit: 30000,
    status: 'Active',
  });
  assert.deepEqual(fixture.repository.listActivity().map(({ action }) => action), ['Created', 'Updated']);
});

test('confirms Room ID and capacity before assigning a newly created Resident', (t) => {
  const fixture = createServiceFixture(t);
  const assigned = fixture.service.createResident(validResident({ roomId: 'A-1' }));

  assert.equal(assigned.roomId, 'A-1');
  assert.deepEqual(fixture.roomChecks, ['A-1']);
  assert.deepEqual(fixture.repository.listActivity().map(({ action }) => action), [
    'Created',
    'Assigned to Room A-1',
  ]);
});

test('rejects unknown or full Rooms before saving a Resident assignment', (t) => {
  const fixture = createServiceFixture(t);

  assert.throws(
    () => fixture.service.createResident(validResident({ roomId: 'missing' })),
    (error) => error.status === 400 && /Room ID was not found/.test(error.message),
  );
  assert.equal(fixture.service.listResidents().length, 0);

  for (let number = 1; number <= 4; number += 1) {
    fixture.service.createResident(validResident({
      residentId: `R-${number}`,
      roomId: 'A-1',
    }));
  }
  assert.throws(
    () => fixture.service.createResident(validResident({ residentId: 'R-5', roomId: 'A-1' })),
    (error) => error.status === 409 && /no more than 4 Active Residents/.test(error.message),
  );
  assert.equal(fixture.service.findResident('R-5'), null);
  assert.equal(fixture.service.listResidents().length, 4);
});

test('transfers Active Residents only and applies capacity using the target Room resident count', (t) => {
  const fixture = createServiceFixture(t);
  fixture.service.createResident(validResident({ roomId: 'A-1' }));
  for (let number = 1; number <= 4; number += 1) {
    fixture.service.createResident(validResident({
      residentId: `B-${number}`,
      roomId: 'A-2',
    }));
  }

  assert.throws(
    () => fixture.service.transferResident('R-100', { roomId: 'A-2' }),
    (error) => error.status === 409 && /no more than 4 Active Residents/.test(error.message),
  );
  assert.equal(fixture.service.findResident('R-100').roomId, 'A-1');

  fixture.service.markDeparted('B-1');
  const transferred = fixture.service.transferResident('R-100', { roomId: 'A-2' });
  assert.equal(transferred.roomId, 'A-2');
  assert.deepEqual(fixture.service.listResidentsByRoomId('A-1'), []);
  assert.equal(fixture.service.listActiveResidents().length, 4);
  assert.equal(fixture.repository.listActivity().at(-1).action, 'Transferred to Room A-2');
  assert.deepEqual(fixture.roomChecks.slice(-2), ['A-2', 'A-2']);

  assert.throws(
    () => fixture.service.transferResident('R-100', { roomId: 'A-2' }),
    (error) => error.status === 409 && /already assigned/.test(error.message),
  );
  assert.throws(
    () => fixture.service.transferResident('B-1', { roomId: 'A-1' }),
    (error) => error.status === 409 && /Departed Resident/.test(error.message),
  );
  assert.throws(
    () => fixture.service.transferResident('R-100', { roomId: 'missing' }),
    (error) => error.status === 400 && /Room ID was not found/.test(error.message),
  );
  assert.equal(fixture.service.findResident('R-100').roomId, 'A-2');
});

test('rolls back a room assignment when the activity write fails', (t) => {
  const fixture = createServiceFixture(t, { now: () => null });
  assert.throws(
    () => fixture.service.createResident(validResident({ roomId: 'A-1' })),
    (error) => error.code === 'SQLITE_CONSTRAINT_NOTNULL',
  );
  assert.equal(fixture.service.findResident('R-100'), null);
  assert.deepEqual(fixture.repository.listActivity(), []);
});

test('rolls back a Resident transfer when the transfer activity write fails', (t) => {
  let recordedAt = 1_800_000_000_000;
  const fixture = createServiceFixture(t, { now: () => recordedAt });
  fixture.service.createResident(validResident());
  recordedAt = null;

  assert.throws(
    () => fixture.service.transferResident('R-100', { roomId: 'A-1' }),
    (error) => error.code === 'SQLITE_CONSTRAINT_NOTNULL',
  );
  assert.equal(fixture.service.findResident('R-100').roomId, null);
  assert.deepEqual(fixture.repository.listActivity().map(({ action }) => action), ['Created']);
});

test('marks Departed without deleting the Resident or changing its ID', (t) => {
  const fixture = createServiceFixture(t);
  fixture.service.createResident(validResident());

  const departed = fixture.service.markDeparted('R-100');

  assert.equal(departed.status, 'Departed');
  assert.equal(fixture.service.findResident('R-100').residentId, 'R-100');
  assert.equal(fixture.service.listResidents().length, 1);
  assert.deepEqual(fixture.service.listActiveResidents(), []);
  assert.deepEqual(
    fixture.repository.listActivity().map(({ resident_id, action }) => [resident_id, action]),
    [['R-100', 'Created'], ['R-100', 'Marked Departed']],
  );
  assert.throws(
    () => fixture.service.markDeparted('R-100'),
    (error) => error.status === 409 && /already Departed/.test(error.message),
  );
});

test('rejects invalid input and rolls back a Resident save if its activity write fails', (t) => {
  const fixture = createServiceFixture(t);

  for (const resident of [
    validResident({ residentId: ' ' }),
    validResident({ joinDate: '2026-02-30' }),
    validResident({ securityDeposit: -1 }),
    validResident({ status: 'Departed' }),
  ]) {
    assert.throws(
      () => fixture.service.createResident(resident),
      (error) => error.status === 400,
    );
  }
  assert.equal(fixture.service.listResidents().length, 0);

  const failingFixture = createServiceFixture(t, { now: () => null });
  assert.throws(
    () => failingFixture.service.createResident(validResident()),
    (error) => error.code === 'SQLITE_CONSTRAINT_NOTNULL',
  );

  assert.equal(failingFixture.service.findResident('R-100'), null);
  assert.deepEqual(failingFixture.repository.listActivity(), []);
});

test('protects Resident routes and uses Room Management public capacity checks', async (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'hostel-warden-resident-http-'));
  const databasePath = path.join(directory, 'residents.sqlite');
  const authentication = createAuthentication({
    databasePath,
    sessionSecret: SESSION_SECRET,
    initialWarden: { email: WARDEN_EMAIL, password: WARDEN_PASSWORD },
    sendResetEmail: async () => {},
  });
  let roomManagement;
  const roomManagementInterface = {
    getRoomCapacity(roomId) {
      return roomManagement.getRoomCapacity(roomId);
    },
  };
  const residentManagement = createResidentManagement({ databasePath, roomManagement: roomManagementInterface });
  roomManagement = createRoomManagement({ databasePath, residentManagement });
  const server = createApplication(authentication, {
    residentManagement,
    roomManagement,
    serveFrontend: false,
  }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    roomManagement.close();
    residentManagement.close();
    authentication.close();
    await new Promise((resolve) => setTimeout(resolve, 50));
    rmSync(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });

  const unauthorized = await fetch(`${baseUrl}/api/residents/R-100`);
  assert.equal(unauthorized.status, 401);

  const signIn = await fetch(`${baseUrl}/api/auth/sign-in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: WARDEN_EMAIL, password: WARDEN_PASSWORD }),
  });
  assert.equal(signIn.status, 200);
  const cookie = signIn.headers.get('set-cookie').split(';', 1)[0];

  for (const roomId of ['A-1', 'A-2']) {
    const createRoom = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ roomId, floor: 'Ground' }),
    });
    assert.equal(createRoom.status, 201);
  }

  const create = await fetch(`${baseUrl}/api/residents`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify(validResident()),
  });
  assert.equal(create.status, 201);

  const assignment = await fetch(`${baseUrl}/api/residents/R-100/transfer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ roomId: 'A-1' }),
  });
  assert.equal(assignment.status, 200);
  assert.equal((await assignment.json()).roomId, 'A-1');

  for (let number = 1; number <= 3; number += 1) {
    const createAssigned = await fetch(`${baseUrl}/api/residents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify(validResident({ residentId: `R-10${number}`, roomId: 'A-1' })),
    });
    assert.equal(createAssigned.status, 201);
  }

  const createFifth = await fetch(`${baseUrl}/api/residents`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify(validResident({ residentId: 'R-105', roomId: 'A-1' })),
  });
  assert.equal(createFifth.status, 409);

  const transfer = await fetch(`${baseUrl}/api/residents/R-100/transfer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ roomId: 'A-1' }),
  });
  assert.equal(transfer.status, 409);
  assert.match((await transfer.json()).error, /already assigned/);

  const actualTransfer = await fetch(`${baseUrl}/api/residents/R-100/transfer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ roomId: 'A-2' }),
  });
  assert.equal(actualTransfer.status, 200);
  assert.equal((await actualTransfer.json()).roomId, 'A-2');

  const find = await fetch(`${baseUrl}/api/residents/R-100`, { headers: { Cookie: cookie } });
  assert.equal(find.status, 200);
  assert.equal((await find.json()).roomId, 'A-2');
});
