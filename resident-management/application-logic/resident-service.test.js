import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createAuthentication } from '../../authentication/index.js';
import { createApplication } from '../../server-entry.js';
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
  const service = createResidentService({ repository, now });

  t.after(() => {
    repository.close();
    rmSync(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });

  return { databasePath, directory, repository, service };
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

test('refuses room assignments and transfers without changing the Resident', (t) => {
  const fixture = createServiceFixture(t);
  fixture.service.createResident(validResident());

  for (const attempt of [
    () => fixture.service.createResident(validResident({ residentId: 'R-101', roomId: 'A-1' })),
    () => fixture.service.updateResident('R-100', { roomId: 'A-1' }),
    () => fixture.service.transferResident('R-100', { roomId: 'A-1' }),
  ]) {
    assert.throws(
      attempt,
      (error) => error.status === 409 && /Room Management confirmation/.test(error.message),
    );
  }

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

test('protects Resident routes with Authentication and reports unavailable transfers', async (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'hostel-warden-resident-http-'));
  const databasePath = path.join(directory, 'residents.sqlite');
  const authentication = createAuthentication({
    databasePath,
    sessionSecret: SESSION_SECRET,
    initialWarden: { email: WARDEN_EMAIL, password: WARDEN_PASSWORD },
    sendResetEmail: async () => {},
  });
  const residentManagement = createResidentManagement({ databasePath });
  const server = createApplication(authentication, {
    residentManagement,
    serveFrontend: false,
  }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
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

  const create = await fetch(`${baseUrl}/api/residents`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify(validResident()),
  });
  assert.equal(create.status, 201);

  const transfer = await fetch(`${baseUrl}/api/residents/R-100/transfer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ roomId: 'A-1' }),
  });
  assert.equal(transfer.status, 409);
  assert.match((await transfer.json()).error, /Room Management confirmation/);

  const find = await fetch(`${baseUrl}/api/residents/R-100`, { headers: { Cookie: cookie } });
  assert.equal(find.status, 200);
  assert.equal((await find.json()).roomId, null);
});
