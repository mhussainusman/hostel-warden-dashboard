import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import test from 'node:test';
import { createAuthentication } from '../../authentication/index.js';
import { createApplication } from '../../server-entry.js';
import { createPaymentManagement } from '../index.js';
import { createPaymentRepository } from '../data-access/payment-repository.js';
import { createPaymentService } from './payment-service.js';

const WARDEN_EMAIL = 'warden@example.test';
const WARDEN_PASSWORD = 'correct-demo-password';
const SESSION_SECRET = 'test-session-secret-with-at-least-32-bytes';
const ACTIVE_RESIDENT = {
  residentId: 'R-100',
  fullName: 'Synthetic Active Resident',
  status: 'Active',
  joinDate: '2026-03-01',
};

function createFixture(t, {
  residents = [ACTIVE_RESIDENT],
  now = () => Date.UTC(2026, 2, 4, 12),
} = {}) {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'hostel-warden-payment-'));
  const databasePath = path.join(directory, 'payments.sqlite');
  const repository = createPaymentRepository({ databasePath });
  const residentManagement = {
    listActiveResidents() {
      return residents.filter((resident) => resident.status === 'Active');
    },
    getResidentById(residentId) {
      return residents.find((resident) => resident.residentId === residentId) || null;
    },
  };
  const service = createPaymentService({ repository, residentManagement, now });

  t.after(() => {
    repository.close();
    rmSync(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });

  return { databasePath, repository, service };
}

function enterFirstMonth(fixture, month = '2026-03', rentAmount = '45000') {
  return fixture.service.initializeMonth(month, {
    rentAmounts: [{ residentId: ACTIVE_RESIDENT.residentId, rentAmount }],
  });
}

test('explicitly initializes Unpaid records once, loads repeat access, and carries rent into later months', (t) => {
  const fixture = createFixture(t);
  const initialized = enterFirstMonth(fixture);
  assert.deepEqual(initialized, [{
    residentId: 'R-100',
    billingMonth: '2026-03',
    rentAmount: 45000,
    dueDate: '2026-03-07',
    paymentDate: null,
    status: 'Unpaid',
  }]);
  assert.deepEqual(fixture.service.getMonth('2026-03').residents[0].paymentRecord, initialized[0]);

  const repeatedInitialization = fixture.service.initializeMonth('2026-03', { rentAmounts: [] });
  assert.deepEqual(repeatedInitialization, initialized);
  assert.equal(fixture.repository.listActivity().length, 1);
  const database = new Database(fixture.databasePath);
  try {
    assert.deepEqual(
      database.pragma('table_info(payment_records)').map(({ name }) => name),
      ['resident_id', 'billing_month', 'rent_amount', 'due_date', 'payment_date', 'status'],
    );
    assert.equal(fixture.repository.updateActivity, undefined);
    assert.equal(fixture.repository.deleteActivity, undefined);
  } finally {
    database.close();
  }

  const nextMonth = fixture.service.initializeMonth('2026-04', { rentAmounts: [] });
  assert.equal(nextMonth[0].rentAmount, 45000);
  assert.equal(nextMonth[0].dueDate, '2026-04-07');
  assert.deepEqual(
    fixture.repository.listActivity().map(({ billing_month, action }) => [billing_month, action]),
    [['2026-03', 'Initialized Unpaid'], ['2026-04', 'Initialized Unpaid']],
  );
});

test('initializes only Active Residents returned through Resident Management', (t) => {
  const departedResident = {
    residentId: 'R-OLD',
    fullName: 'Synthetic Departed Resident',
    status: 'Departed',
  };
  const fixture = createFixture(t, { residents: [ACTIVE_RESIDENT, departedResident] });
  const monthData = fixture.service.getMonth('2026-03');
  assert.deepEqual(monthData.residents.map(({ residentId }) => residentId), ['R-100']);

  const initialized = fixture.service.initializeMonth('2026-03', {
    rentAmounts: [{ residentId: 'R-100', rentAmount: 45000 }],
  });
  assert.deepEqual(initialized.map(({ residentId }) => residentId), ['R-100']);
  assert.equal(fixture.repository.getPaymentRecord('R-OLD', '2026-03'), null);
});

test('marks full rent Paid after confirmation and records the payment date', (t) => {
  const fixture = createFixture(t);
  enterFirstMonth(fixture);

  const paidRecord = fixture.service.markPaid('R-100', '2026-03', { confirmed: true });
  assert.deepEqual(paidRecord, {
    residentId: 'R-100',
    billingMonth: '2026-03',
    rentAmount: 45000,
    dueDate: '2026-03-07',
    paymentDate: '2026-03-04',
    status: 'Paid',
  });
  assert.deepEqual(
    fixture.repository.listActivity().map(({ action }) => action),
    ['Initialized Unpaid', 'Marked Paid'],
  );
});

test('requires confirmation, leaves a cancelled action unchanged, and rejects amount input', (t) => {
  const fixture = createFixture(t);
  enterFirstMonth(fixture);

  assert.throws(
    () => fixture.service.markPaid('R-100', '2026-03', { confirmed: false }),
    (error) => error.status === 400 && /Confirm Mark as Paid/.test(error.message),
  );
  assert.throws(
    () => fixture.service.markPaid('R-100', '2026-03', { confirmed: true, amount: 45000 }),
    (error) => error.status === 400 && /does not accept a payment amount/.test(error.message),
  );
  assert.equal(fixture.repository.getPaymentRecord('R-100', '2026-03').status, 'Unpaid');
  assert.equal(fixture.repository.listActivity().length, 1);

  const screen = readFileSync(new URL('../screens/PaymentManagementApp.jsx', import.meta.url), 'utf8');
  assert.match(screen, /window\.confirm\(/);
  assert.match(screen, /if \(!confirmed\) \{\s*return;/);
  assert.match(screen, /body: JSON\.stringify\(\{ confirmed: true \}\)/);
});

test('refuses a duplicate Mark as Paid action without changing the existing record', (t) => {
  const fixture = createFixture(t);
  enterFirstMonth(fixture);
  fixture.service.markPaid('R-100', '2026-03', { confirmed: true });

  assert.throws(
    () => fixture.service.markPaid('R-100', '2026-03', { confirmed: true }),
    (error) => error.status === 409 && /already Paid/.test(error.message),
  );
  assert.equal(fixture.repository.listActivity().length, 2);
});

test('rejects invalid months, unknown Residents, and months without a Payment Record', (t) => {
  const fixture = createFixture(t);
  assert.throws(
    () => fixture.service.getMonth('2026-13'),
    (error) => error.status === 400 && /valid billing month/.test(error.message),
  );
  assert.throws(
    () => fixture.service.initializeMonth('2026-03', { rentAmounts: [] }),
    (error) => error.status === 400 && /Enter the monthly rent/.test(error.message),
  );
  assert.throws(
    () => fixture.service.initializeMonth('2026-03', {
      rentAmounts: [{ residentId: 'R-MISSING', rentAmount: 45000 }],
    }),
    (error) => error.status === 400 && /not an Active Resident/.test(error.message),
  );
  assert.throws(
    () => fixture.service.markPaid('R-MISSING', '2026-03', { confirmed: true }),
    (error) => error.status === 404 && /Resident not found/.test(error.message),
  );
  assert.throws(
    () => fixture.service.markPaid('R-100', '2026-03', { confirmed: true }),
    (error) => error.status === 404 && /Payment Record not found/.test(error.message),
  );
  assert.throws(
    () => fixture.service.markPaid('R-100', '2026-14', { confirmed: true }),
    (error) => error.status === 400 && /valid billing month/.test(error.message),
  );
});

test('rolls back initialization and Mark as Paid when the activity write fails', (t) => {
  const secondResident = {
    residentId: 'R-101',
    fullName: 'Synthetic Second Resident',
    status: 'Active',
  };
  const initializationFixture = createFixture(t, {
    residents: [ACTIVE_RESIDENT, secondResident],
  });
  const initializationDatabase = new Database(initializationFixture.databasePath);
  initializationDatabase.exec(`
    CREATE TRIGGER reject_payment_activity
    BEFORE INSERT ON payment_activity
    WHEN NEW.resident_id = 'R-101'
    BEGIN
      SELECT RAISE(ABORT, 'activity failure');
    END;
  `);
  initializationDatabase.close();

  assert.throws(
    () => initializationFixture.service.initializeMonth('2026-03', {
      rentAmounts: [
        { residentId: 'R-100', rentAmount: 45000 },
        { residentId: 'R-101', rentAmount: 47000 },
      ],
    }),
    /activity failure/,
  );
  assert.equal(initializationFixture.repository.getPaymentRecord('R-100', '2026-03'), null);
  assert.equal(initializationFixture.repository.getPaymentRecord('R-101', '2026-03'), null);
  assert.deepEqual(initializationFixture.repository.listActivity(), []);

  const markFixture = createFixture(t);
  enterFirstMonth(markFixture);
  const markDatabase = new Database(markFixture.databasePath);
  markDatabase.exec(`
    CREATE TRIGGER reject_payment_activity
    BEFORE INSERT ON payment_activity
    BEGIN
      SELECT RAISE(ABORT, 'activity failure');
    END;
  `);
  markDatabase.close();

  assert.throws(
    () => markFixture.service.markPaid('R-100', '2026-03', { confirmed: true }),
    /activity failure/,
  );
  assert.equal(markFixture.repository.getPaymentRecord('R-100', '2026-03').status, 'Unpaid');
  assert.equal(markFixture.repository.getPaymentRecord('R-100', '2026-03').payment_date, null);
  assert.equal(markFixture.repository.listActivity().length, 1);
});

test('reconciles selected-month totals and late fees from all recorded Payment Records without writing', (t) => {
  const secondActiveResident = {
    residentId: 'R-200',
    fullName: 'Synthetic Active Two',
    status: 'Active',
    joinDate: '2026-03-01',
  };
  const departedResident = {
    residentId: 'R-OLD',
    fullName: 'Synthetic Departed Resident',
    status: 'Departed',
    joinDate: '2025-01-01',
  };
  const fixture = createFixture(t, {
    residents: [ACTIVE_RESIDENT, secondActiveResident, departedResident],
    now: () => Date.UTC(2026, 2, 20, 12),
  });
  fixture.service.initializeMonth('2026-03', {
    rentAmounts: [
      { residentId: 'R-100', rentAmount: 45000 },
      { residentId: 'R-200', rentAmount: 50000 },
    ],
  });
  fixture.service.markPaid('R-100', '2026-03', { confirmed: true });
  fixture.repository.initializeMonth({
    records: [{
      residentId: 'R-OLD',
      billingMonth: '2026-03',
      rentAmount: 20000,
      dueDate: '2026-03-07',
    }],
    recordedAt: Date.UTC(2026, 2, 20, 12),
  });
  const recordsBefore = [
    ...fixture.repository.listRecordsForResident('R-100'),
    ...fixture.repository.listRecordsForResident('R-200'),
    ...fixture.repository.listRecordsForResident('R-OLD'),
  ];
  const activityBefore = fixture.repository.listActivity();

  const summary = fixture.service.getDashboardSummary('2026-03');

  assert.deepEqual(summary, {
    month: '2026-03',
    collectedRent: 45000,
    outstandingDues: 76000,
    records: [
      {
        residentId: 'R-100',
        billingMonth: '2026-03',
        rentAmount: 45000,
        dueDate: '2026-03-07',
        paymentDate: '2026-03-20',
        status: 'Paid',
        lateFee: 0,
      },
      {
        residentId: 'R-200',
        billingMonth: '2026-03',
        rentAmount: 50000,
        dueDate: '2026-03-07',
        paymentDate: null,
        status: 'Unpaid',
        lateFee: 3000,
      },
      {
        residentId: 'R-OLD',
        billingMonth: '2026-03',
        rentAmount: 20000,
        dueDate: '2026-03-07',
        paymentDate: null,
        status: 'Unpaid',
        lateFee: 3000,
      },
    ],
  });
  assert.deepEqual([
    ...fixture.repository.listRecordsForResident('R-100'),
    ...fixture.repository.listRecordsForResident('R-200'),
    ...fixture.repository.listRecordsForResident('R-OLD'),
  ], recordsBefore);
  assert.deepEqual(fixture.repository.listActivity(), activityBefore);
  assert.throws(
    () => fixture.service.getDashboardSummary('2026-13'),
    (error) => error.status === 400,
  );
  assert.deepEqual(fixture.repository.listActivity(), activityBefore);
});

test('protects Payment Management routes and serves authenticated initialization and Mark as Paid', async (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'hostel-warden-payment-http-'));
  const databasePath = path.join(directory, 'payments.sqlite');
  const authentication = createAuthentication({
    databasePath,
    sessionSecret: SESSION_SECRET,
    initialWarden: { email: WARDEN_EMAIL, password: WARDEN_PASSWORD },
    sendResetEmail: async () => {},
  });
  const paymentManagement = createPaymentManagement({
    databasePath,
    residentManagement: {
      listActiveResidents() {
        return [ACTIVE_RESIDENT];
      },
      getResidentById(residentId) {
        return residentId === ACTIVE_RESIDENT.residentId ? ACTIVE_RESIDENT : null;
      },
    },
    now: () => Date.UTC(2026, 2, 4, 12),
  });
  const server = createApplication(authentication, {
    paymentManagement,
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
    authentication.close();
    await new Promise((resolve) => setTimeout(resolve, 50));
    rmSync(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });

  const unauthorizedRead = await fetch(`${baseUrl}/api/payments/2026-03`);
  assert.equal(unauthorizedRead.status, 401);
  const unauthorizedTimeline = await fetch(`${baseUrl}/api/payments/R-100/timeline`);
  assert.equal(unauthorizedTimeline.status, 401);
  const unauthorizedWrite = await fetch(`${baseUrl}/api/payments/2026-03/initialize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rentAmounts: [{ residentId: 'R-100', rentAmount: 45000 }] }),
  });
  assert.equal(unauthorizedWrite.status, 401);
  const unauthorizedMark = await fetch(`${baseUrl}/api/payments/2026-03/R-100/mark-paid`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ confirmed: true }),
  });
  assert.equal(unauthorizedMark.status, 401);

  const signIn = await fetch(`${baseUrl}/api/auth/sign-in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: WARDEN_EMAIL, password: WARDEN_PASSWORD }),
  });
  assert.equal(signIn.status, 200);
  const cookie = signIn.headers.get('set-cookie').split(';', 1)[0];
  const initialize = await fetch(`${baseUrl}/api/payments/2026-03/initialize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({
      rentAmounts: [{ residentId: 'R-100', rentAmount: 45000 }],
    }),
  });
  assert.equal(initialize.status, 200);
  assert.equal((await initialize.json())[0].status, 'Unpaid');

  const timelineBeforePayment = await fetch(`${baseUrl}/api/payments/R-100/timeline`, {
    headers: { Cookie: cookie },
  });
  assert.equal(timelineBeforePayment.status, 200);
  assert.equal((await timelineBeforePayment.json()).months[0].status, 'Unpaid');

  const markPaid = await fetch(`${baseUrl}/api/payments/2026-03/R-100/mark-paid`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ confirmed: true }),
  });
  assert.equal(markPaid.status, 200);
  assert.equal((await markPaid.json()).status, 'Paid');
  const timelineAfterPayment = await fetch(`${baseUrl}/api/payments/R-100/timeline`, {
    headers: { Cookie: cookie },
  });
  assert.equal(timelineAfterPayment.status, 200);
  assert.equal((await timelineAfterPayment.json()).months[0].status, 'Paid');
});

function listJavaScriptFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      return listJavaScriptFiles(entryPath);
    }
    return entry.isFile() && /\.(js|jsx)$/.test(entry.name) ? [entryPath] : [];
  });
}

test('only Payment Management contains SQL writes to Payment Records', () => {
  const projectRoot = fileURLToPath(new URL('../../', import.meta.url));
  const otherComponents = [
    'authentication',
    'resident-management',
    'room-management',
    'visitor-log',
    'maintenance-tracking',
    'dashboard-and-search',
    'report-export',
  ];
  const paymentRecordWrite = /(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+["'`]?payment_records\b/i;
  const paymentMarkAction = /\/api\/payments\/[^"'`\s]*mark-paid|Mark as Paid/i;

  for (const component of otherComponents) {
    for (const filePath of listJavaScriptFiles(path.join(projectRoot, component))) {
      const source = readFileSync(filePath, 'utf8');
      assert.doesNotMatch(source, paymentRecordWrite, filePath);
      assert.doesNotMatch(source, paymentMarkAction, filePath);
    }
  }
});

test('creates no record or charge for a month before the Resident joined', (t) => {
  const fixture = createFixture(t);

  assert.deepEqual(fixture.service.getMonth('2026-02').residents, []);
  assert.deepEqual(fixture.service.initializeMonth('2026-02', { rentAmounts: [] }), []);
  assert.equal(fixture.repository.getPaymentRecord('R-100', '2026-02'), null);
});

test('opening a month creates missing records from the carried rent, but not for future months', (t) => {
  const fixture = createFixture(t, { now: () => Date.UTC(2026, 3, 10, 12) });

  assert.equal(fixture.service.openMonth('2026-03').residents[0].paymentRecord, null);
  enterFirstMonth(fixture);
  assert.equal(fixture.service.openMonth('2026-04').residents[0].paymentRecord.rentAmount, 45000);
  fixture.service.openMonth('2026-04');
  assert.equal(fixture.repository.listActivity().length, 2);
  assert.equal(fixture.service.openMonth('2026-05').residents[0].paymentRecord, null);
});

test('supplies current-month Payment Status, showing Unpaid when no record exists', (t) => {
  const fixture = createFixture(t);

  assert.deepEqual(fixture.service.getCurrentPaymentStatuses(['R-100']), {
    month: '2026-03',
    statuses: [{ residentId: 'R-100', status: 'Unpaid' }],
  });
  enterFirstMonth(fixture);
  fixture.service.markPaid('R-100', '2026-03', { confirmed: true });
  assert.equal(fixture.service.getCurrentPaymentStatuses(['R-100']).statuses[0].status, 'Paid');
});
