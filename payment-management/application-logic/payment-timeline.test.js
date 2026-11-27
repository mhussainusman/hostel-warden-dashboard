import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createPaymentRepository } from '../data-access/payment-repository.js';
import { createPaymentService } from './payment-service.js';

const DAY = 24 * 60 * 60 * 1000;

function createTimelineFixture(t, {
  resident = {
    residentId: 'R-100',
    fullName: 'Synthetic Active Resident',
    status: 'Active',
    joinDate: '2026-03-01',
  },
  now = () => Date.UTC(2026, 3, 15, 12),
} = {}) {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'hostel-warden-timeline-'));
  const databasePath = path.join(directory, 'payments.sqlite');
  const repository = createPaymentRepository({ databasePath });
  const residentManagement = {
    getResidentById(residentId) {
      return resident.residentId === residentId ? resident : null;
    },
    listActiveResidents() {
      return resident.status === 'Active' ? [resident] : [];
    },
  };
  const service = createPaymentService({ repository, residentManagement, now });

  t.after(() => {
    repository.close();
    rmSync(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });

  return { resident, repository, service };
}

function initializeMonth(fixture, month, rentAmount = 45000) {
  return fixture.service.initializeMonth(month, {
    rentAmounts: month === '2026-03'
      ? [{ residentId: 'R-100', rentAmount }]
      : [],
  });
}

test('calculates the grace boundary and late fee in Payment Management; Paid months have no fee', (t) => {
  const clock = { timestamp: Date.UTC(2026, 3, 14, 12) };
  const fixture = createTimelineFixture(t, { now: () => clock.timestamp });
  initializeMonth(fixture, '2026-03');
  initializeMonth(fixture, '2026-04');
  fixture.service.markPaid('R-100', '2026-03', { confirmed: true });

  const onGracePeriodEnd = fixture.service.getResidentTimeline('R-100');
  const aprilOnGracePeriodEnd = onGracePeriodEnd.months.find(({ billingMonth }) => billingMonth === '2026-04');
  assert.equal(aprilOnGracePeriodEnd.dueDate, '2026-04-07');
  assert.equal(aprilOnGracePeriodEnd.gracePeriodDays, 7);
  assert.equal(aprilOnGracePeriodEnd.gracePeriodEndDate, '2026-04-14');
  assert.equal(aprilOnGracePeriodEnd.lateFee, 0);
  assert.equal(onGracePeriodEnd.months[0].status, 'Paid');
  assert.equal(onGracePeriodEnd.months[0].lateFee, 0);

  clock.timestamp += DAY;
  const onFirstLateDay = fixture.service.getResidentTimeline('R-100');
  const aprilOnFirstLateDay = onFirstLateDay.months.find(({ billingMonth }) => billingMonth === '2026-04');
  assert.equal(aprilOnFirstLateDay.lateFee, 500);
});

test('orders the timeline by month and shows missing months as Unpaid without saving them', (t) => {
  const fixture = createTimelineFixture(t, {
    now: () => Date.UTC(2026, 4, 15, 12),
  });
  initializeMonth(fixture, '2026-03');
  initializeMonth(fixture, '2026-05');
  fixture.service.markPaid('R-100', '2026-03', { confirmed: true });
  const activityCount = fixture.repository.listActivity().length;

  const timeline = fixture.service.getResidentTimeline('R-100');
  assert.equal(timeline.startMonth, '2026-03');
  assert.equal(timeline.endMonth, '2026-05');
  assert.deepEqual(timeline.months.map(({ billingMonth }) => billingMonth), [
    '2026-03',
    '2026-04',
    '2026-05',
  ]);
  assert.equal(timeline.months.some(({ billingMonth }) => billingMonth > '2026-05'), false);
  assert.equal(timeline.months[0].status, 'Paid');
  assert.equal(timeline.months[0].lateFee, 0);
  assert.deepEqual(timeline.months[1], {
    residentId: 'R-100',
    billingMonth: '2026-04',
    status: 'Unpaid',
    rentAmount: null,
    dueDate: '2026-04-07',
    gracePeriodDays: 7,
    gracePeriodEndDate: '2026-04-14',
    paymentDate: null,
    lateFee: 31 * 500,
    hasPaymentRecord: false,
  });
  assert.equal(timeline.months[2].status, 'Unpaid');
  assert.equal(timeline.months[2].lateFee, 500);
  assert.equal(fixture.repository.getPaymentRecord('R-100', '2026-04'), null);
  assert.equal(fixture.repository.listActivity().length, activityCount);
});

test('bounds Active and Departed timelines and flags the Departed fallback cutoff', (t) => {
  const fixture = createTimelineFixture(t, {
    now: () => Date.UTC(2026, 5, 15, 12),
  });
  initializeMonth(fixture, '2026-03');
  initializeMonth(fixture, '2026-05');

  fixture.resident.status = 'Departed';
  const timeline = fixture.service.getResidentTimeline('R-100');
  assert.equal(timeline.residentStatus, 'Departed');
  assert.equal(timeline.endMonth, '2026-05');
  assert.equal(timeline.departureCutoffUnresolved, true);
  assert.equal(timeline.departureCutoffSource, 'last-saved-payment-record');
  assert.deepEqual(timeline.months.map(({ billingMonth }) => billingMonth), [
    '2026-03',
    '2026-04',
    '2026-05',
  ]);
  assert.equal(timeline.months.some(({ billingMonth }) => billingMonth === '2026-06'), false);

  const departedWithoutRecords = createTimelineFixture(t, {
    resident: {
      residentId: 'R-200',
      fullName: 'Synthetic Departed Resident',
      status: 'Departed',
      joinDate: '2026-02-01',
    },
  });
  const emptyTimeline = departedWithoutRecords.service.getResidentTimeline('R-200');
  assert.equal(emptyTimeline.endMonth, null);
  assert.equal(emptyTimeline.departureCutoffUnresolved, true);
  assert.equal(emptyTimeline.departureCutoffSource, 'no-saved-payment-record');
  assert.deepEqual(emptyTimeline.months, []);
});

test('rejects invalid and missing Residents and invalid Join Dates', (t) => {
  const fixture = createTimelineFixture(t);
  assert.throws(
    () => fixture.service.getResidentTimeline(' '),
    (error) => error.status === 400,
  );
  assert.throws(
    () => fixture.service.getResidentTimeline('R-MISSING'),
    (error) => error.status === 404 && /Resident not found/.test(error.message),
  );

  fixture.resident.joinDate = '2026-02-30';
  assert.throws(
    () => fixture.service.getResidentTimeline('R-100'),
    /invalid Join Date/,
  );
});

test('Dashboard and Search renders Payment Management timeline values through one read-only search request', () => {
  const screen = readFileSync(
    new URL('../../dashboard-and-search/screens/DashboardAndSearchApp.jsx', import.meta.url),
    'utf8',
  );
  assert.match(screen, /\/api\/search\/residents\/\$\{encodeURIComponent\(residentId\)\}\/timeline/);
  assert.doesNotMatch(screen, /\/api\/(?:residents|payments)\//);
  assert.match(screen, /\{month\.status\}/);
  assert.match(screen, /\{month\.dueDate\}/);
  assert.match(screen, /\{month\.gracePeriodDays\}/);
  assert.match(screen, /\{month\.gracePeriodEndDate\}/);
  assert.match(screen, /\{month\.lateFee\}/);
  assert.doesNotMatch(screen, /500|lateFee\s*=/);
  assert.doesNotMatch(screen, /method:\s*['"](?:POST|PUT|PATCH|DELETE)/i);
});
