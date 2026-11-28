import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createPaymentManagement } from '../../payment-management/index.js';
import { createPaymentRepository } from '../../payment-management/data-access/payment-repository.js';
import {
  createDashboardSearchService,
  DashboardSearchError,
} from './search-service.js';

const resident = {
  residentId: 'R-100',
  fullName: 'Synthetic Resident',
  roomId: 'Room-1',
  joinDate: '2026-03-01',
  securityDeposit: 5000,
  status: 'Active',
};

const timeline = {
  residentId: 'R-100',
  residentStatus: 'Active',
  startMonth: '2026-03',
  endMonth: '2026-03',
  departureCutoffUnresolved: false,
  departureCutoffSource: null,
  months: [{
    residentId: 'R-100',
    billingMonth: '2026-03',
    status: 'Paid',
    rentAmount: 45000,
    dueDate: '2026-03-07',
    gracePeriodDays: 7,
    gracePeriodEndDate: '2026-03-14',
    paymentDate: '2026-03-05',
    lateFee: 0,
    hasPaymentRecord: true,
  }],
};

function createService({
  residentResult = resident,
  timelineResult = timeline,
} = {}) {
  const calls = { residentIds: [], timelineIds: [] };
  const service = createDashboardSearchService({
    residentManagement: {
      getResidentById(residentId) {
        calls.residentIds.push(residentId);
        return residentResult;
      },
    },
    paymentManagement: {
      getResidentTimelineData(residentId) {
        calls.timelineIds.push(residentId);
        return timelineResult;
      },
    },
  });
  return { calls, service };
}

test('composes the exact Resident with the timeline returned by Payment Management', () => {
  const { calls, service } = createService();
  const result = service.searchResidentTimeline('R-100');

  assert.deepEqual(calls, {
    residentIds: ['R-100'],
    timelineIds: ['R-100'],
  });
  assert.deepEqual(result, {
    resident: {
      residentId: 'R-100',
      fullName: 'Synthetic Resident',
      status: 'Active',
    },
    timeline,
  });
  assert.equal(result.timeline.months[0].status, 'Paid');
  assert.equal(result.timeline.months[0].lateFee, 0);
});

test('rejects blank and malformed input before asking either owner', () => {
  const { calls, service } = createService();

  for (const residentId of ['', '   ', null, undefined, 100]) {
    assert.throws(
      () => service.searchResidentTimeline(residentId),
      (error) => error instanceof DashboardSearchError && error.status === 400,
    );
  }
  assert.deepEqual(calls, { residentIds: [], timelineIds: [] });
});

test('returns a clear no-match result and does not ask Payment Management for an unknown ID', () => {
  const { calls, service } = createService({ residentResult: null });

  assert.throws(
    () => service.searchResidentTimeline('R-404'),
    (error) => error instanceof DashboardSearchError
      && error.status === 404
      && error.message === 'No Resident matches that Resident ID.',
  );
  assert.deepEqual(calls, { residentIds: ['R-404'], timelineIds: [] });
});

test('rejects owner responses associated with a different Resident ID', () => {
  const mismatchedResident = createService({
    residentResult: { ...resident, residentId: 'R-200' },
  });
  assert.throws(
    () => mismatchedResident.service.searchResidentTimeline('R-100'),
    /different Resident ID/,
  );
  assert.deepEqual(mismatchedResident.calls.timelineIds, []);

  const mismatchedTimeline = createService({
    timelineResult: { ...timeline, residentId: 'R-200' },
  });
  assert.throws(
    () => mismatchedTimeline.service.searchResidentTimeline('R-100'),
    /different Resident or an invalid timeline/,
  );

  const mismatchedMonth = createService({
    timelineResult: {
      ...timeline,
      months: [{ ...timeline.months[0], residentId: 'R-200' }],
    },
  });
  assert.throws(
    () => mismatchedMonth.service.searchResidentTimeline('R-100'),
    /different Resident or an invalid timeline/,
  );
});

test('exposes only minimum Resident identity fields and leaves timeline values to Payment Management', () => {
  const serviceSource = readFileSync(new URL('./search-service.js', import.meta.url), 'utf8');
  const screenSource = readFileSync(
    new URL('../screens/DashboardAndSearchApp.jsx', import.meta.url),
    'utf8',
  );
  const result = createService().service.searchResidentTimeline('R-100');

  assert.deepEqual(Object.keys(result.resident).sort(), ['fullName', 'residentId', 'status']);
  assert.doesNotMatch(serviceSource, /calculateLateFee|PAYMENT_GRACE_PERIOD|500/);
  assert.match(screenSource, /\/api\/search\/residents\/\$\{encodeURIComponent\(residentId\)\}\/timeline/);
  assert.doesNotMatch(screenSource, /\/api\/(?:residents|payments)\//);
  assert.doesNotMatch(screenSource, /method:\s*['"](?:POST|PUT|PATCH|DELETE)/i);
  assert.doesNotMatch(screenSource, /500|lateFee\s*=/);
});

test('requires both owner public query interfaces', () => {
  assert.throws(
    () => createDashboardSearchService({ residentManagement: {}, paymentManagement: {} }),
    /Resident Management’s public Resident lookup interface/,
  );
});

test('Payment Management public timeline query is read-only and owns the returned status', (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'hostel-search-payment-interface-'));
  const databasePath = path.join(directory, 'payments.sqlite');
  const paymentManagement = createPaymentManagement({
    databasePath,
    residentManagement: {
      getResidentById() {
        throw new Error('Payment Management must not call a third component to answer (ADR-001 R6).');
      },
      listActiveResidents() {
        throw new Error('Payment Management must not call a third component to answer (ADR-001 R6).');
      },
    },
    now: () => Date.UTC(2026, 2, 10, 12),
  });
  const repository = createPaymentRepository({ databasePath });
  t.after(() => {
    repository.close();
    paymentManagement.close();
    rmSync(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });

  const result = paymentManagement.getResidentTimelineData('R-100', resident);
  assert.equal(result.residentId, 'R-100');
  assert.equal(result.months.length, 1);
  assert.equal(result.months[0].status, 'Unpaid');
  assert.equal(repository.getPaymentRecord('R-100', '2026-03'), null);
  assert.equal(repository.listActivity().length, 0);
  assert.throws(
    () => paymentManagement.getResidentTimelineData('R-404', resident),
    (error) => error.status === 404,
  );
});
