import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { createDashboardAndSearch } from '../index.js';
import {
  createDashboardService,
  DashboardAndSearchError,
} from './dashboard-service.js';

const residents = [
  { residentId: 'R-100', fullName: 'Synthetic Active One', status: 'Active' },
  { residentId: 'R-200', fullName: 'Synthetic Departed One', status: 'Departed' },
  { residentId: 'R-300', fullName: 'Synthetic Active Two', status: 'Active' },
];

function createOwnerInterfaces({
  allResidents = residents,
  activeResidents = [residents[0], residents[2]],
  paymentSummary = {
    month: '2026-03',
    collectedRent: 30000,
    outstandingDues: 26500,
    records: [
      { residentId: 'R-100', status: 'Paid', rentAmount: 30000, lateFee: 0 },
      { residentId: 'R-200', status: 'Unpaid', rentAmount: 25000, lateFee: 1500 },
    ],
  },
  roomSummary = { occupiedRoomCount: 1, vacantRoomCount: 2 },
} = {}) {
  const calls = [];
  return {
    calls,
    residentManagement: {
      getResidentById(residentId) {
        return allResidents.find((resident) => resident.residentId === residentId) || null;
      },
      listResidents() {
        calls.push(['listResidents']);
        return allResidents;
      },
      getDashboardSummary() {
        calls.push(['getDashboardSummary']);
        return { activeResidentCount: activeResidents.length, activeResidents };
      },
    },
    paymentManagement: {
      getResidentTimelineData() {
        return null;
      },
      getDashboardSummary(month) {
        calls.push(['paymentSummary', month]);
        return paymentSummary;
      },
    },
    roomManagement: {
      getDashboardRoomSummary() {
        calls.push(['roomSummary']);
        return roomSummary;
      },
    },
  };
}

test('composes the selected month using each owner interface and preserves status separation', () => {
  const owners = createOwnerInterfaces();
  const service = createDashboardService(owners);

  const dashboard = service.getDashboard('2026-03');

  assert.deepEqual(owners.calls, [
    ['listResidents'],
    ['getDashboardSummary'],
    ['paymentSummary', '2026-03'],
    ['roomSummary'],
  ]);
  assert.deepEqual(dashboard, {
    month: '2026-03',
    metrics: {
      collectedRent: 30000,
      outstandingDues: 26500,
      activeResidentCount: 2,
      occupiedRoomCount: 1,
      vacantRoomCount: 2,
    },
    residentLists: {
      collectedRent: [{
        residentId: 'R-100',
        fullName: 'Synthetic Active One',
        residentStatus: 'Active',
        paymentStatus: 'Paid',
        rentAmount: 30000,
        lateFee: 0,
      }],
      outstandingDues: [{
        residentId: 'R-200',
        fullName: 'Synthetic Departed One',
        residentStatus: 'Departed',
        paymentStatus: 'Unpaid',
        rentAmount: 25000,
        lateFee: 1500,
      }],
      activeResidents: [
        {
          residentId: 'R-100',
          fullName: 'Synthetic Active One',
          residentStatus: 'Active',
        },
        {
          residentId: 'R-300',
          fullName: 'Synthetic Active Two',
          residentStatus: 'Active',
        },
      ],
    },
  });
  assert.equal(dashboard.residentLists.outstandingDues[0].residentStatus, 'Departed');
  assert.equal(dashboard.residentLists.outstandingDues[0].paymentStatus, 'Unpaid');
});

test('empty records and rooms produce zero metrics and explicit empty resident lists', () => {
  const owners = createOwnerInterfaces({
    allResidents: [],
    activeResidents: [],
    paymentSummary: {
      month: '2026-03',
      collectedRent: 0,
      outstandingDues: 0,
      records: [],
    },
    roomSummary: { occupiedRoomCount: 0, vacantRoomCount: 0 },
  });

  assert.deepEqual(createDashboardService(owners).getDashboard('2026-03'), {
    month: '2026-03',
    metrics: {
      collectedRent: 0,
      outstandingDues: 0,
      activeResidentCount: 0,
      occupiedRoomCount: 0,
      vacantRoomCount: 0,
    },
    residentLists: { collectedRent: [], outstandingDues: [], activeResidents: [] },
  });
});

test('a month with no Payment Records is not treated as an Unpaid record', () => {
  const owners = createOwnerInterfaces({
    paymentSummary: {
      month: '2026-03',
      collectedRent: 0,
      outstandingDues: 0,
      records: [],
    },
  });

  const dashboard = createDashboardService(owners).getDashboard('2026-03');
  assert.equal(dashboard.metrics.activeResidentCount, 2);
  assert.deepEqual(dashboard.residentLists.outstandingDues, []);
});

test('rejects malformed or impossible months before asking any owner', () => {
  const owners = createOwnerInterfaces();
  const service = createDashboardService(owners);

  for (const month of ['2026-00', '2026-13', '2026-3', '2026-03-01', '', null]) {
    assert.throws(
      () => service.getDashboard(month),
      (error) => error instanceof DashboardAndSearchError && error.status === 400,
    );
  }
  assert.deepEqual(owners.calls, []);
});

test('rejects owner data that cannot be reconciled or has invalid summary values', () => {
  const missingResident = createOwnerInterfaces({
    paymentSummary: {
      month: '2026-03',
      collectedRent: 100,
      outstandingDues: 0,
      records: [{ residentId: 'R-MISSING', status: 'Paid', rentAmount: 100, lateFee: 0 }],
    },
  });
  assert.throws(
    () => createDashboardService(missingResident).getDashboard('2026-03'),
    /cannot be matched to Resident Management/,
  );

  const invalidTotal = createOwnerInterfaces({
    paymentSummary: {
      month: '2026-03',
      collectedRent: -1,
      outstandingDues: 0,
      records: [],
    },
  });
  assert.throws(
    () => createDashboardService(invalidTotal).getDashboard('2026-03'),
    /invalid dashboard total/,
  );
});

test('Dashboard and Search exposes only a GET handler and has no database or write access', () => {
  const owners = createOwnerInterfaces();
  const dashboardInterface = createDashboardAndSearch(owners);
  assert.deepEqual(Object.keys(dashboardInterface), ['getDashboard', 'getResidentTimeline']);

  const componentRoot = fileURLToPath(new URL('../', import.meta.url));
  const sourceFiles = [];
  function collectJavaScriptFiles(directory) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const entryPath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        collectJavaScriptFiles(entryPath);
      } else if (/\.(js|jsx)$/.test(entry.name) && !entry.name.endsWith('.test.js')) {
        sourceFiles.push(entryPath);
      }
    }
  }
  collectJavaScriptFiles(componentRoot);
  const screenSource = readFileSync(
    path.join(componentRoot, 'screens', 'DashboardAndSearchApp.jsx'),
    'utf8',
  );
  assert.match(screenSource, /type="month"/);
  assert.match(screenSource, /No residents match this summary/);
  assert.match(screenSource, /aria-pressed=/);
  for (const filePath of sourceFiles) {
    const source = readFileSync(filePath, 'utf8');
    assert.doesNotMatch(source, /\b(?:openDatabase|better-sqlite3)\b/i, filePath);
    assert.doesNotMatch(source, /\b(?:INSERT\s+INTO|UPDATE\s+\w+|DELETE\s+FROM)\b/i, filePath);
    assert.doesNotMatch(source, /\bmethod\s*:\s*['"`](?:POST|PUT|PATCH|DELETE)['"`]/i, filePath);
  }
});
