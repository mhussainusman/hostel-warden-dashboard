import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import { createReportExport } from '../index.js';
import {
  createReportExportService,
  ReportExportError,
} from './report-export-service.js';

const EXPORT_DATE = Date.UTC(2026, 10, 27);

function makeOwners({
  residents = [
    { residentId: 'R-100', roomId: '101', status: 'Active' },
    { residentId: 'R-200', roomId: '102', status: 'Departed' },
  ],
  summary = {
    month: '2026-03',
    collectedRent: 30000,
    outstandingDues: 26500,
    records: [
      { residentId: 'R-100', rentAmount: 30000, status: 'Paid', lateFee: 0 },
      { residentId: 'R-200', rentAmount: 25000, status: 'Unpaid', lateFee: 1500 },
    ],
  },
  roomNumbers = new Map([['101', '101'], ['102', '102']]),
} = {}) {
  const calls = [];
  return {
    calls,
    residentManagement: {
      listResidents() {
        calls.push(['listResidents']);
        return residents;
      },
    },
    roomManagement: {
      getRoomNumber(roomId) {
        calls.push(['getRoomNumber', roomId]);
        return roomNumbers.get(roomId) ?? null;
      },
    },
    paymentManagement: {
      getDashboardSummary(month) {
        calls.push(['getDashboardSummary', month]);
        return summary;
      },
    },
  };
}

test('composes saved Payment Records through the owner interfaces without calculating payment totals or fees', () => {
  const owners = makeOwners();
  const service = createReportExportService({ ...owners, now: () => EXPORT_DATE });

  const report = service.createMonthlyReport('2026-03');

  assert.deepEqual(owners.calls, [
    ['getDashboardSummary', '2026-03'],
    ['listResidents'],
    ['getRoomNumber', '101'],
    ['getRoomNumber', '102'],
  ]);
  assert.deepEqual(report.rows, [
    {
      residentId: 'R-100',
      roomNumber: '101',
      rentAmount: 30000,
      paymentStatus: 'Paid',
      lateFee: 0,
    },
    {
      residentId: 'R-200',
      roomNumber: '102',
      rentAmount: 25000,
      paymentStatus: 'Unpaid',
      lateFee: 1500,
    },
  ]);
  const collectedRentFromRows = report.rows
    .filter((row) => row.paymentStatus === 'Paid')
    .reduce((total, row) => total + row.rentAmount, 0);
  const outstandingDuesFromRows = report.rows
    .filter((row) => row.paymentStatus === 'Unpaid')
    .reduce((total, row) => total + row.rentAmount + row.lateFee, 0);
  assert.equal(report.collectedRent, collectedRentFromRows);
  assert.equal(report.outstandingDues, outstandingDuesFromRows);
  assert.equal(report.filename, 'hostel-rent-collection-2026-03.csv');
  assert.equal(report.exportDate, '2026-11-27');
});

test('exports UTF-8 BOM, approved metadata, exact header, row shape, and owner totals', () => {
  const service = createReportExportService({
    ...makeOwners(),
    now: () => EXPORT_DATE,
  });

  const report = service.createMonthlyReport('2026-03');

  assert.equal(report.csv.charCodeAt(0), 0xFEFF);
  assert.equal(report.csv, [
    '\uFEFF"Selected month","2026-03"',
    '"Export date","2026-11-27"',
    '"Residents included","2"',
    '',
    '"Resident ID","Room Number","Monthly Rent","Payment Status","Late Fee"',
    '"R-100","101","30000","Paid","0"',
    '"R-200","102","25000","Unpaid","1500"',
    '',
    '"Total rent collected","30000"',
    '"Outstanding dues","26500"',
    '',
  ].join('\r\n'));
  const csvRows = report.csv.replace(/^\uFEFF/, '').trimEnd().split('\r\n');
  assert.deepEqual(csvRows.slice(4, 7).map((row) => row.split(',').length), [5, 5, 5]);
});

test('quotes commas, quotes, and embedded newlines in all CSV fields', () => {
  const owners = makeOwners({
    residents: [{ residentId: 'R,"one', roomId: '101', status: 'Active' }],
    summary: {
      month: '2026-03',
      collectedRent: 1200,
      outstandingDues: 0,
      records: [{
        residentId: 'R,"one',
        rentAmount: 1200,
        status: 'Paid',
        lateFee: 0,
      }],
    },
    roomNumbers: new Map([['101', 'Room,\n"101"']]),
  });
  const report = createReportExportService({ ...owners, now: () => EXPORT_DATE })
    .createMonthlyReport('2026-03');

  assert.ok(report.csv.includes('"R,""one","Room,\n""101""","1200","Paid","0"'));
});

test('empty data produces an empty resident section and zero owner totals', () => {
  const owners = makeOwners({
    residents: [],
    summary: {
      month: '2026-03',
      collectedRent: 0,
      outstandingDues: 0,
      records: [],
    },
  });
  const report = createReportExportService({ ...owners, now: () => EXPORT_DATE })
    .createMonthlyReport('2026-03');

  assert.deepEqual(owners.calls, [['getDashboardSummary', '2026-03']]);
  assert.equal(report.residentCount, 0);
  assert.deepEqual(report.rows, []);
  assert.match(report.csv, /"Residents included","0"/);
  assert.match(report.csv, /"Total rent collected","0"/);
  assert.match(report.csv, /"Outstanding dues","0"/);
});

test('invalid months are rejected before asking any owner', () => {
  const owners = makeOwners();
  const service = createReportExportService({ ...owners, now: () => EXPORT_DATE });

  for (const month of ['0000-01', '2026-00', '2026-13', '2026-3', '2026-03-01', '', null]) {
    assert.throws(
      () => service.createMonthlyReport(month),
      (error) => error instanceof ReportExportError && error.status === 400,
    );
  }
  assert.deepEqual(owners.calls, []);
});

test('uses Room Management only once per unique current Room ID', () => {
  const owners = makeOwners({
    residents: [
      { residentId: 'R-1', roomId: '101', status: 'Active' },
      { residentId: 'R-2', roomId: '101', status: 'Departed' },
    ],
    summary: {
      month: '2026-03',
      collectedRent: 100,
      outstandingDues: 200,
      records: [
        { residentId: 'R-1', rentAmount: 100, status: 'Paid', lateFee: 0 },
        { residentId: 'R-2', rentAmount: 150, status: 'Unpaid', lateFee: 50 },
      ],
    },
  });
  const report = createReportExportService({ ...owners, now: () => EXPORT_DATE })
    .createMonthlyReport('2026-03');

  assert.equal(report.rows[0].roomNumber, '101');
  assert.equal(report.rows[1].roomNumber, '101');
  assert.equal(owners.calls.filter(([name]) => name === 'getRoomNumber').length, 1);
});

test('handles a synthetic 100-Resident export within the agreed two-second target', () => {
  const residents = Array.from({ length: 100 }, (_, index) => ({
    residentId: `R-${String(index + 1).padStart(3, '0')}`,
    roomId: `ROOM-${Math.floor(index / 4) + 1}`,
    status: 'Active',
  }));
  const records = residents.map((resident, index) => ({
    residentId: resident.residentId,
    rentAmount: 10000,
    status: index % 2 === 0 ? 'Paid' : 'Unpaid',
    lateFee: index % 2 === 0 ? 0 : 500,
  }));
  const owners = makeOwners({
    residents,
    summary: {
      month: '2026-03',
      collectedRent: 500000,
      outstandingDues: 525000,
      records,
    },
    roomNumbers: new Map(residents.map(({ roomId }) => [roomId, roomId])),
  });
  const service = createReportExportService({ ...owners, now: () => EXPORT_DATE });
  const startedAt = performance.now();
  const report = service.createMonthlyReport('2026-03');
  const elapsedMs = performance.now() - startedAt;

  assert.equal(report.residentCount, 100);
  assert.equal(report.rows.length, 100);
  assert.ok(elapsedMs < 2000, `Synthetic export took ${elapsedMs.toFixed(1)} ms.`);
  assert.equal(owners.calls.filter(([name]) => name === 'getRoomNumber').length, 25);
});

test('Report Export is read-only and has no database access or write path', () => {
  const owners = makeOwners();
  const reportExport = createReportExport({ ...owners, now: () => EXPORT_DATE });
  assert.deepEqual(Object.keys(reportExport), ['getMonthlyReport']);

  const componentRoot = fileURLToPath(new URL('../', import.meta.url));
  assert.equal(readdirSync(componentRoot).some((entry) => ['data-access', 'business-rules'].includes(entry)), false);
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
  for (const filePath of sourceFiles) {
    const source = readFileSync(filePath, 'utf8');
    assert.doesNotMatch(source, /\b(?:openDatabase|better-sqlite3|node:sqlite)\b/i, filePath);
    assert.doesNotMatch(source, /\b(?:INSERT\s+INTO|UPDATE\s+\w+|DELETE\s+FROM)\b/i, filePath);
    assert.doesNotMatch(source, /\bmethod\s*:\s*['"`](?:POST|PUT|PATCH|DELETE)['"`]/i, filePath);
  }
});
