import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import test from 'node:test';
import { createAuthentication } from '../../authentication/index.js';
import { createApplication } from '../../server-entry.js';
import { createResidentManagement } from '../../resident-management/index.js';
import { createRoomManagement } from '../index.js';
import { createRoomRepository } from '../data-access/room-repository.js';
import { createRoomService } from './room-service.js';

const WARDEN_EMAIL = 'warden@example.test';
const WARDEN_PASSWORD = 'correct-demo-password';
const SESSION_SECRET = 'test-session-secret-with-at-least-32-bytes';

function createServiceFixture(t, { residents = [], now = () => 1_800_000_000_000 } = {}) {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'hostel-warden-room-'));
  const databasePath = path.join(directory, 'rooms.sqlite');
  const repository = createRoomRepository({ databasePath });
  const service = createRoomService({
    repository,
    residentManagement: {
      listResidentsByRoomId(roomId) {
        return residents.filter((resident) => resident.roomId === roomId);
      },
    },
    now,
  });

  t.after(() => {
    repository.close();
    rmSync(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });

  return { databasePath, directory, repository, service };
}

function validRoom(overrides = {}) {
  return { roomId: 'A-1', floor: 'Ground', ...overrides };
}

test('creates and updates Room master data with fixed capacity and append-only activity', (t) => {
  const fixture = createServiceFixture(t);
  const created = fixture.service.createRoom(validRoom());

  assert.deepEqual(created, {
    roomId: 'A-1',
    floor: 'Ground',
    capacity: 4,
    roomStatus: 'Vacant',
  });
  assert.deepEqual(fixture.service.getRoomCapacity('A-1'), { roomId: 'A-1', capacity: 4 });
  assert.equal(fixture.service.getRoomCapacity('missing'), null);

  const updated = fixture.service.updateRoom('A-1', { floor: 'First' });
  assert.deepEqual(updated, {
    roomId: 'A-1',
    floor: 'First',
    capacity: 4,
    roomStatus: 'Vacant',
  });
  assert.deepEqual(fixture.service.listRooms(), [updated]);
  assert.deepEqual(
    fixture.repository.listActivity().map(({ room_id, action, recorded_at }) => [room_id, action, recorded_at]),
    [['A-1', 'Created', 1_800_000_000_000], ['A-1', 'Updated', 1_800_000_000_000]],
  );
  assert.equal(fixture.repository.updateActivity, undefined);
  assert.equal(fixture.repository.deleteActivity, undefined);
});

test('enforces only the approved four-bed capacity and exposes confirmation without Resident writes', (t) => {
  const fixture = createServiceFixture(t);
  assert.throws(
    () => fixture.service.createRoom(validRoom({ capacity: 3 })),
    (error) => error.status === 400 && /fixed capacity of 4/.test(error.message),
  );
  assert.throws(
    () => fixture.service.createRoom(validRoom({ capacity: 5 })),
    (error) => error.status === 400 && /fixed capacity of 4/.test(error.message),
  );

  const room = fixture.service.createRoom(validRoom({ capacity: 4 }));
  assert.equal(room.capacity, 4);
  assert.equal(fixture.service.getRoomCapacity(room.roomId).capacity, 4);
  assert.equal(fixture.service.assignResident, undefined);
  assert.equal(fixture.service.transferResident, undefined);

  const database = new Database(fixture.databasePath);
  try {
    assert.deepEqual(
      database.pragma('table_info(rooms)').map(({ name }) => name),
      ['room_id', 'floor', 'capacity'],
    );
    assert.deepEqual(
      database.pragma('table_info(room_activity)').map(({ name }) => name),
      ['activity_id', 'room_id', 'action', 'recorded_at'],
    );
    assert.equal(database.prepare("SELECT COUNT(*) AS count FROM sqlite_master WHERE name = 'room_status'").get().count, 0);
  } finally {
    database.close();
  }
});

test('calculates Occupied and Vacant from Resident Management Active Residents on each read', (t) => {
  const residents = [];
  const fixture = createServiceFixture(t, { residents });
  fixture.service.createRoom(validRoom());
  fixture.service.createRoom(validRoom({ roomId: 'A-2' }));

  assert.deepEqual(
    fixture.service.listRooms().map(({ roomId, roomStatus }) => [roomId, roomStatus]),
    [['A-1', 'Vacant'], ['A-2', 'Vacant']],
  );

  residents.push({ roomId: 'A-1', status: 'Active' });
  residents.push({ roomId: 'A-1', status: 'Departed' });
  assert.deepEqual(
    fixture.service.listRooms().map(({ roomId, roomStatus }) => [roomId, roomStatus]),
    [['A-1', 'Occupied'], ['A-2', 'Vacant']],
  );

  residents.splice(0, 1);
  assert.equal(fixture.service.listRooms()[0].roomStatus, 'Vacant');
});

test('rejects invalid Room data, duplicates, unknown updates, and invalid confirmation IDs', (t) => {
  const fixture = createServiceFixture(t);

  for (const room of [
    validRoom({ roomId: ' ' }),
    validRoom({ floor: '' }),
    validRoom({ status: 'Occupied' }),
    validRoom({ capacity: '4' }),
  ]) {
    assert.throws(() => fixture.service.createRoom(room), (error) => error.status === 400);
  }
  fixture.service.createRoom(validRoom());
  assert.throws(
    () => fixture.service.createRoom(validRoom()),
    (error) => error.status === 409 && /already exists/.test(error.message),
  );
  assert.throws(
    () => fixture.service.updateRoom('missing', { floor: 'Second' }),
    (error) => error.status === 404,
  );
  assert.throws(
    () => fixture.service.updateRoom('A-1', { capacity: 3 }),
    (error) => error.status === 400,
  );
  assert.throws(
    () => fixture.service.getRoomCapacity(' '),
    (error) => error.status === 400,
  );
  assert.equal(fixture.repository.listRooms().length, 1);
});

test('rolls back Room changes if the Room activity write fails', (t) => {
  const fixture = createServiceFixture(t);
  fixture.service.createRoom(validRoom());
  const database = new Database(fixture.databasePath);
  try {
    database.exec(`
      CREATE TRIGGER reject_room_activity
      BEFORE INSERT ON room_activity
      BEGIN
        SELECT RAISE(FAIL, 'synthetic activity failure');
      END;
    `);
  } finally {
    database.close();
  }

  assert.throws(
    () => fixture.service.createRoom(validRoom({ roomId: 'A-2' })),
    /synthetic activity failure/,
  );
  assert.deepEqual(fixture.service.getRoomCapacity('A-1'), { roomId: 'A-1', capacity: 4 });
  assert.throws(
    () => fixture.service.updateRoom('A-1', { floor: 'Second' }),
    /synthetic activity failure/,
  );
  assert.equal(fixture.repository.getRoom('A-1').floor, 'Ground');
  assert.equal(fixture.repository.getRoom('A-2'), undefined);
  assert.deepEqual(fixture.repository.listActivity().map(({ action }) => action), ['Created']);
});

test('protects Room routes with Authentication and returns Room capacity via the public interface', async (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'hostel-warden-room-http-'));
  const databasePath = path.join(directory, 'rooms.sqlite');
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

  assert.equal((await fetch(`${baseUrl}/api/rooms`)).status, 401);

  const signIn = await fetch(`${baseUrl}/api/auth/sign-in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: WARDEN_EMAIL, password: WARDEN_PASSWORD }),
  });
  assert.equal(signIn.status, 200);
  const cookie = signIn.headers.get('set-cookie').split(';', 1)[0];
  const headers = { 'Content-Type': 'application/json', Cookie: cookie };

  const create = await fetch(`${baseUrl}/api/rooms`, {
    method: 'POST',
    headers,
    body: JSON.stringify(validRoom()),
  });
  assert.equal(create.status, 201);
  assert.equal((await create.json()).capacity, 4);

  const list = await fetch(`${baseUrl}/api/rooms`, { headers });
  assert.equal(list.status, 200);
  assert.deepEqual(
    (await list.json()).map(({ roomId, roomStatus }) => [roomId, roomStatus]),
    [['A-1', 'Vacant']],
  );
  assert.deepEqual(roomManagement.getRoomCapacity('A-1'), { roomId: 'A-1', capacity: 4 });
  const capacity = roomManagement.getRoomCapacity('A-1').capacity;
  assert.equal(3 < capacity, true);
  assert.equal(4 < capacity, false);
  assert.equal(roomManagement.getRoomCapacity('missing'), null);
  assert.equal(roomManagement.createResident, undefined);
  assert.equal(roomManagement.transferResident, undefined);
  assert.equal(roomManagement.updateActivity, undefined);
  assert.equal(roomManagement.deleteActivity, undefined);
});
