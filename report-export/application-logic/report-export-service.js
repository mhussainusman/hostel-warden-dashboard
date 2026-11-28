// FR-16, BR-08–09, CON-05–06: Report Export errors and owner-provided CSV read model.
export class ReportExportError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ReportExportError';
    this.status = status;
  }
}

function validateMonth(value) {
  if (typeof value !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value) || value.startsWith('0000-')) {
    throw new ReportExportError('Choose a valid report month in YYYY-MM format.', 400);
  }
  return value;
}

function assertAmount(value, label) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${label} returned an invalid report amount.`);
  }
}

function quoteCsvField(value) {
  return `"${String(value ?? '').replaceAll('"', '""')}"`;
}

function formatCsv(report) {
  const csvRows = [
    ['Selected month', report.month],
    ['Export date', report.exportDate],
    ['Residents included', report.residentCount],
    [],
    ['Resident ID', 'Room Number', 'Monthly Rent', 'Payment Status', 'Late Fee'],
    ...report.rows.map((row) => [
      row.residentId,
      row.roomNumber,
      row.rentAmount,
      row.paymentStatus,
      row.lateFee,
    ]),
    [],
    ['Total rent collected', report.collectedRent],
    ['Outstanding dues', report.outstandingDues],
  ];

  return `\uFEFF${csvRows.map((row) => row.map(quoteCsvField).join(',')).join('\r\n')}\r\n`;
}

function getExportDate(now) {
  const timestamp = now();
  if (!Number.isSafeInteger(timestamp) || !Number.isFinite(new Date(timestamp).getTime())) {
    throw new Error('Report Export received an invalid current time.');
  }
  return new Date(timestamp).toISOString().slice(0, 10);
}

function getResidentsById(residents) {
  if (!Array.isArray(residents)) {
    throw new Error('Resident Management returned an invalid Resident list for the report.');
  }

  const residentsById = new Map();
  for (const resident of residents) {
    if (
      !resident
      || typeof resident.residentId !== 'string'
      || resident.residentId.trim() === ''
      || (resident.status !== 'Active' && resident.status !== 'Departed')
      || (resident.roomId !== null && typeof resident.roomId !== 'string')
    ) {
      throw new Error('Resident Management returned invalid Resident information for the report.');
    }
    if (residentsById.has(resident.residentId)) {
      throw new Error('Resident Management returned duplicate Resident IDs for the report.');
    }
    residentsById.set(resident.residentId, resident);
  }
  return residentsById;
}

function getPaymentSummary(paymentManagement, month) {
  const summary = paymentManagement.getDashboardSummary(month);
  if (!summary || summary.month !== month || !Array.isArray(summary.records)) {
    throw new Error('Payment Management returned an invalid monthly report summary.');
  }
  assertAmount(summary.collectedRent, 'Payment Management');
  assertAmount(summary.outstandingDues, 'Payment Management');
  return summary;
}

function createReportRows({ records, residentsById, roomManagement }) {
  const roomNumbers = new Map();
  const seenResidentIds = new Set();
  return records.map((record) => {
    if (
      !record
      || typeof record.residentId !== 'string'
      || record.residentId.trim() === ''
      || (record.status !== 'Paid' && record.status !== 'Unpaid')
    ) {
      throw new Error('Payment Management returned an invalid Payment Record for the report.');
    }
    if (seenResidentIds.has(record.residentId)) {
      throw new Error('Payment Management returned duplicate monthly Payment Records for a Resident.');
    }
    seenResidentIds.add(record.residentId);
    assertAmount(record.rentAmount, 'Payment Management');
    assertAmount(record.lateFee, 'Payment Management');

    const resident = residentsById.get(record.residentId);
    if (!resident) {
      throw new Error('Payment Management returned a record that cannot be matched to Resident Management.');
    }

    let roomNumber = '';
    if (resident.roomId !== null) {
      if (resident.roomId.trim() === '') {
        throw new Error('Resident Management returned an invalid Room ID for the report.');
      }
      if (!roomNumbers.has(resident.roomId)) {
        roomNumbers.set(resident.roomId, roomManagement.getRoomNumber(resident.roomId));
      }
      roomNumber = roomNumbers.get(resident.roomId);
      if (typeof roomNumber !== 'string' || roomNumber.trim() === '') {
        throw new Error('Room Management could not resolve a Resident Room ID for the report.');
      }
    }

    return {
      residentId: record.residentId,
      roomNumber,
      rentAmount: record.rentAmount,
      paymentStatus: record.status,
      lateFee: record.lateFee,
    };
  });
}

// FR-16, BR-08–09: Payment Management alone supplies fees and totals; Report Export only formats owner data.
export function createReportExportService({
  residentManagement,
  roomManagement,
  paymentManagement,
  now = Date.now,
} = {}) {
  if (
    !residentManagement
    || typeof residentManagement.listResidents !== 'function'
    || !roomManagement
    || typeof roomManagement.getRoomNumber !== 'function'
    || !paymentManagement
    || typeof paymentManagement.getDashboardSummary !== 'function'
    || typeof now !== 'function'
  ) {
    throw new TypeError('Report Export requires the Resident, Room, and Payment public read interfaces.');
  }

  return {
    createMonthlyReport(monthInput) {
      const month = validateMonth(monthInput);
      const paymentSummary = getPaymentSummary(paymentManagement, month);
      const residentsById = paymentSummary.records.length > 0
        ? getResidentsById(residentManagement.listResidents())
        : new Map();
      const rows = createReportRows({
        records: paymentSummary.records,
        residentsById,
        roomManagement,
      });
      const report = {
        month,
        exportDate: getExportDate(now),
        residentCount: rows.length,
        rows,
        collectedRent: paymentSummary.collectedRent,
        outstandingDues: paymentSummary.outstandingDues,
        filename: `hostel-rent-collection-${month}.csv`,
      };

      return { ...report, csv: formatCsv(report) };
    },
  };
}
