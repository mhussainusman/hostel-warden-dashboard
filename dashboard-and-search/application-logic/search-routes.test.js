import assert from 'node:assert/strict';
import test from 'node:test';
import { createDashboardAndSearch } from '../index.js';
import { createApplication } from '../../server-entry.js';

const resident = {
  residentId: 'R-100',
  fullName: 'Synthetic Resident',
  roomId: null,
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

async function createFixture(t, { authenticated = true } = {}) {
  const calls = { residentIds: [], timelineIds: [] };
  const dashboardAndSearch = createDashboardAndSearch({
    residentManagement: {
      getResidentById(residentId) {
        calls.residentIds.push(residentId);
        return resident.residentId === residentId ? resident : null;
      },
      listResidents() {
        return [];
      },
      getDashboardSummary() {
        return { activeResidentCount: 0, activeResidents: [] };
      },
    },
    paymentManagement: {
      getResidentTimelineData(residentId) {
        calls.timelineIds.push(residentId);
        return residentId === timeline.residentId ? timeline : null;
      },
      getDashboardSummary(month) {
        return { month, collectedRent: 0, outstandingDues: 0, records: [] };
      },
    },
    roomManagement: {
      getDashboardRoomSummary() {
        return { occupiedRoomCount: 0, vacantRoomCount: 0 };
      },
    },
  });
  const emptyAuthHandler = (_request, response) => response.status(204).end();
  const authentication = {
    sessionMiddleware: (_request, _response, next) => next(),
    getSignInStatus: emptyAuthHandler,
    signIn: emptyAuthHandler,
    requestPasswordReset: emptyAuthHandler,
    resetPassword: emptyAuthHandler,
    signOut: emptyAuthHandler,
    requireAuthenticated: (_request, response, next) => {
      if (!authenticated) {
        response.status(401).json({ error: 'Warden authentication required.' });
        return;
      }
      next();
    },
  };
  const app = createApplication(authentication, {
    dashboardAndSearch,
    serveFrontend: false,
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  }));
  const { port } = server.address();
  return { calls, url: `http://127.0.0.1:${port}` };
}

test('authenticated search route returns one matching Resident and their Payment Management timeline', async (t) => {
  const fixture = await createFixture(t);
  const response = await fetch(`${fixture.url}/api/search/residents/R-100/timeline`);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    resident: {
      residentId: 'R-100',
      fullName: 'Synthetic Resident',
      status: 'Active',
    },
    timeline,
  });
  assert.deepEqual(fixture.calls, {
    residentIds: ['R-100'],
    timelineIds: ['R-100'],
  });
});

test('rejects unauthenticated access before reading either owner', async (t) => {
  const fixture = await createFixture(t, { authenticated: false });
  const response = await fetch(`${fixture.url}/api/search/residents/R-100/timeline`);

  assert.equal(response.status, 401);
  assert.deepEqual(fixture.calls, { residentIds: [], timelineIds: [] });
});

test('unknown Resident IDs return no-match and never disclose a timeline', async (t) => {
  const fixture = await createFixture(t);
  const response = await fetch(`${fixture.url}/api/search/residents/R-404/timeline`);

  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), {
    error: 'No Resident matches that Resident ID.',
  });
  assert.deepEqual(fixture.calls, {
    residentIds: ['R-404'],
    timelineIds: [],
  });
});

test('rejects an empty Resident ID before querying either owner', async (t) => {
  const fixture = await createFixture(t);
  const response = await fetch(`${fixture.url}/api/search/residents/%20/timeline`);

  assert.equal(response.status, 400);
  assert.deepEqual(fixture.calls, { residentIds: [], timelineIds: [] });
});

test('search route has no write method or write path', async (t) => {
  const fixture = await createFixture(t);
  const response = await fetch(`${fixture.url}/api/search/residents/R-100/timeline`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}',
  });

  assert.equal(response.status, 404);
  assert.deepEqual(fixture.calls, { residentIds: [], timelineIds: [] });
});
