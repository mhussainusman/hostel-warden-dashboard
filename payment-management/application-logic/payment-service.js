import {
  calculateLateFee,
  getGracePeriodEndDate,
  getPaymentDueDate,
  PAYMENT_GRACE_PERIOD_DAYS,
  validateBillingMonth,
  validateMonthlyRentAmount,
} from '../business-rules/payment-rules.js';

// FR-07–09, FR-12: Payment Management owns timeline status and fee calculations and uses Resident Management's interface.
export class PaymentManagementError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'PaymentManagementError';
    this.status = status;
  }
}

function toPaymentRecord(row) {
  if (!row) {
    return null;
  }
  return {
    residentId: row.resident_id,
    billingMonth: row.billing_month,
    rentAmount: row.rent_amount,
    dueDate: row.due_date,
    paymentDate: row.payment_date,
    status: row.status,
  };
}

function validateResidentId(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new PaymentManagementError('Choose a valid Resident ID.', 400);
  }
  return value.trim();
}

function ensureObject(data, label) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new PaymentManagementError(`${label} must be sent as an object.`, 400);
  }
}

function getTimestamp(now) {
  const timestamp = now();
  if (!Number.isSafeInteger(timestamp) || !Number.isFinite(new Date(timestamp).getTime())) {
    throw new Error('Payment Management received an invalid current time.');
  }
  return timestamp;
}

function validateResidentDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error('Resident Management returned an invalid Join Date.');
  }
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== value) {
    throw new Error('Resident Management returned an invalid Join Date.');
  }
  return value;
}

function incrementBillingMonth(billingMonth) {
  const [yearText, monthText] = billingMonth.split('-');
  const year = Number(yearText);
  const month = Number(monthText);
  return month === 12
    ? `${year + 1}-01`
    : `${yearText}-${String(month + 1).padStart(2, '0')}`;
}

function buildTimelineMonths({ residentId, joinDate, endMonth, paymentRecords, currentDate }) {
  const firstMonth = joinDate.slice(0, 7);
  if (!endMonth || firstMonth > endMonth) {
    return [];
  }

  const recordsByMonth = new Map(
    paymentRecords.map((record) => [record.billing_month, record]),
  );
  const months = [];
  for (let billingMonth = firstMonth; billingMonth <= endMonth; billingMonth = incrementBillingMonth(billingMonth)) {
    const record = recordsByMonth.get(billingMonth);
    const dueDate = record?.due_date || getPaymentDueDate(billingMonth);
    const status = record?.status || 'Unpaid';
    months.push({
      residentId,
      billingMonth,
      status,
      rentAmount: record?.rent_amount ?? null,
      dueDate,
      gracePeriodDays: PAYMENT_GRACE_PERIOD_DAYS,
      gracePeriodEndDate: getGracePeriodEndDate(dueDate),
      paymentDate: record?.payment_date ?? null,
      lateFee: calculateLateFee({ status, dueDate, currentDate }),
      hasPaymentRecord: Boolean(record),
    });
  }
  return months;
}

function getActiveResidents(residentManagement) {
  const residents = residentManagement.listActiveResidents();
  if (!Array.isArray(residents)) {
    throw new Error('Resident Management returned an invalid Active Resident list.');
  }
  return residents.filter((resident) => {
    if (!resident || typeof resident.residentId !== 'string' || resident.residentId.trim() === '') {
      throw new Error('Resident Management returned an invalid Active Resident.');
    }
    return resident.status === 'Active';
  });
}

// FR-08, FR-12: No Payment Record is due for a month before the Resident joined.
function listResidentsForMonth(repository, residentManagement, billingMonth) {
  return getActiveResidents(residentManagement).filter((resident) => (
    typeof resident.joinDate !== 'string'
    || resident.joinDate.slice(0, 7) <= billingMonth
    || Boolean(repository.getPaymentRecord(resident.residentId, billingMonth))
  ));
}

function getMonthData(repository, residents, billingMonth) {
  return {
    month: billingMonth,
    residents: residents.map((resident) => {
      const paymentRecord = repository.getPaymentRecord(resident.residentId, billingMonth);
      return {
        residentId: resident.residentId,
        paymentRecord: toPaymentRecord(paymentRecord),
        suggestedRentAmount: paymentRecord
          ? paymentRecord.rent_amount
          : repository.getLatestRentAmount(resident.residentId, billingMonth),
      };
    }),
  };
}

function parseRentAmounts(data) {
  ensureObject(data, 'Initialization details');
  if (Object.keys(data).some((key) => key !== 'rentAmounts')) {
    throw new PaymentManagementError('Only monthly rent amounts for first-time Residents are accepted.', 400);
  }
  if (!Array.isArray(data.rentAmounts)) {
    throw new PaymentManagementError('Monthly rent amounts must be provided as a list.', 400);
  }

  const amounts = new Map();
  for (const entry of data.rentAmounts) {
    ensureObject(entry, 'Monthly rent amount');
    if (Object.keys(entry).some((key) => !['residentId', 'rentAmount'].includes(key))) {
      throw new PaymentManagementError('Only Resident ID and monthly rent are accepted during initialization.', 400);
    }
    const residentId = validateResidentId(entry.residentId);
    if (amounts.has(residentId)) {
      throw new PaymentManagementError('A Resident may have only one rent amount in this initialization.', 400);
    }
    try {
      amounts.set(residentId, validateMonthlyRentAmount(entry.rentAmount));
    } catch (error) {
      throw new PaymentManagementError(error.message, 400);
    }
  }
  return amounts;
}

// FR-09, FR-12: Creates Unpaid monthly records on explicit initialization and marks full rent as Paid.
export function createPaymentService({ repository, residentManagement, now = Date.now }) {
  if (
    !residentManagement
    || typeof residentManagement.listActiveResidents !== 'function'
    || typeof residentManagement.getResidentById !== 'function'
  ) {
    throw new TypeError('Payment Management requires Resident Management public Resident lookup interfaces.');
  }

  // FR-07, FR-08: Builds a timeline from Resident details and Payment-owned records.
  function buildResidentTimeline(residentId, resident) {
    if (resident.status !== 'Active' && resident.status !== 'Departed') {
      throw new Error('Resident Management returned an invalid Resident Status.');
    }
    const joinDate = validateResidentDate(resident.joinDate);
    const timestamp = getTimestamp(now);
    const currentDate = new Date(timestamp).toISOString().slice(0, 10);
    const currentMonth = currentDate.slice(0, 7);
    const paymentRecords = repository.listRecordsForResident(residentId);
    const savedMonths = paymentRecords.map((record) => {
      try {
        validateBillingMonth(record.billing_month);
      } catch {
        throw new Error('Payment Management storage contains an invalid billing month.');
      }
      return record.billing_month;
    });
    const lastSavedMonth = savedMonths.length > 0 ? savedMonths[savedMonths.length - 1] : null;
    const isDeparted = resident.status === 'Departed';
    const endMonth = isDeparted
      ? (lastSavedMonth && lastSavedMonth < currentMonth ? lastSavedMonth : lastSavedMonth ? currentMonth : null)
      : currentMonth;

    return {
      residentId,
      residentStatus: resident.status,
      startMonth: joinDate.slice(0, 7),
      endMonth,
      departureCutoffUnresolved: isDeparted,
      departureCutoffSource: isDeparted
        ? (lastSavedMonth ? 'last-saved-payment-record' : 'no-saved-payment-record')
        : null,
      months: buildTimelineMonths({
        residentId,
        joinDate,
        endMonth,
        paymentRecords,
        currentDate,
      }),
    };
  }

  return {
    getMonth(monthInput) {
      let billingMonth;
      try {
        billingMonth = validateBillingMonth(monthInput);
      } catch (error) {
        throw new PaymentManagementError(error.message, 400);
      }
      return getMonthData(
        repository,
        listResidentsForMonth(repository, residentManagement, billingMonth),
        billingMonth,
      );
    },

    // FR-12: Opening the Payment Management screen creates the month's missing Unpaid records.
    openMonth(monthInput) {
      let billingMonth;
      try {
        billingMonth = validateBillingMonth(monthInput);
      } catch (error) {
        throw new PaymentManagementError(error.message, 400);
      }
      const timestamp = getTimestamp(now);
      const residents = listResidentsForMonth(repository, residentManagement, billingMonth);

      // ASSUMPTION: opening a future month creates nothing; the Warden can still initialize it by button.
      // A Resident with no earlier rent amount waits for the Warden to enter the first one (PRD A-03).
      if (billingMonth <= new Date(timestamp).toISOString().slice(0, 7)) {
        const records = residents
          .filter(({ residentId }) => !repository.getPaymentRecord(residentId, billingMonth))
          .map(({ residentId }) => ({
            residentId,
            billingMonth,
            rentAmount: repository.getLatestRentAmount(residentId, billingMonth),
            dueDate: getPaymentDueDate(billingMonth),
          }))
          .filter(({ rentAmount }) => rentAmount !== null);
        if (records.length > 0) {
          repository.initializeMonth({ records, recordedAt: timestamp });
        }
      }

      return getMonthData(repository, residents, billingMonth);
    },

    // FR-05, Conversation 6: Payment Status for the current month, answered from Payment-owned records.
    getCurrentPaymentStatuses(residentIds) {
      const billingMonth = new Date(getTimestamp(now)).toISOString().slice(0, 7);
      return {
        month: billingMonth,
        statuses: residentIds.map((residentId) => ({
          residentId,
          status: repository.getPaymentRecord(residentId, billingMonth)?.status || 'Unpaid',
        })),
      };
    },

    // FR-01–03: Payment Management supplies selected-month totals and statuses.
    getDashboardSummary(monthInput) {
      let billingMonth;
      try {
        billingMonth = validateBillingMonth(monthInput);
      } catch (error) {
        throw new PaymentManagementError(error.message, 400);
      }

      const currentDate = new Date(getTimestamp(now)).toISOString().slice(0, 10);
      let collectedRent = 0;
      let outstandingDues = 0;
      const records = repository.listRecordsForMonth(billingMonth).map((row) => {
        const paymentRecord = toPaymentRecord(row);
        const lateFee = calculateLateFee({
          status: paymentRecord.status,
          dueDate: paymentRecord.dueDate,
          currentDate,
        });
        if (paymentRecord.status === 'Paid') {
          collectedRent += paymentRecord.rentAmount;
        } else {
          outstandingDues += paymentRecord.rentAmount + lateFee;
        }
        if (!Number.isSafeInteger(collectedRent) || !Number.isSafeInteger(outstandingDues)) {
          throw new Error('Payment Management calculated a dashboard total outside the supported range.');
        }
        return { ...paymentRecord, lateFee };
      });

      return { month: billingMonth, collectedRent, outstandingDues, records };
    },

    getResidentTimeline(residentIdInput) {
      const residentId = validateResidentId(residentIdInput);
      const resident = residentManagement.getResidentById(residentId);
      if (!resident) {
        throw new PaymentManagementError('Resident not found.', 404);
      }
      return buildResidentTimeline(residentId, resident);
    },

    // FR-07, Conversation 3: Answers without calling a third component (ADR-001 R6).
    getTimelineForResident(residentIdInput, resident) {
      const residentId = validateResidentId(residentIdInput);
      if (!resident || resident.residentId !== residentId) {
        throw new PaymentManagementError('Resident not found.', 404);
      }
      return buildResidentTimeline(residentId, resident);
    },

    initializeMonth(monthInput, data) {
      let billingMonth;
      try {
        billingMonth = validateBillingMonth(monthInput);
      } catch (error) {
        throw new PaymentManagementError(error.message, 400);
      }
      const rentAmounts = parseRentAmounts(data);
      const residents = listResidentsForMonth(repository, residentManagement, billingMonth);
      const activeResidentIds = new Set(residents.map(({ residentId }) => residentId));
      const existingRecords = new Map();
      const carriedRents = new Map();

      for (const resident of residents) {
        existingRecords.set(
          resident.residentId,
          repository.getPaymentRecord(resident.residentId, billingMonth),
        );
        carriedRents.set(
          resident.residentId,
          repository.getLatestRentAmount(resident.residentId, billingMonth),
        );
      }

      for (const residentId of rentAmounts.keys()) {
        if (!activeResidentIds.has(residentId)) {
          throw new PaymentManagementError(
            `Resident ${residentId} is not an Active Resident for this month.`,
            400,
          );
        }
        if (existingRecords.get(residentId)) {
          throw new PaymentManagementError(
            `Resident ${residentId} already has a Payment Record for this month.`,
            400,
          );
        }
        if (carriedRents.get(residentId) !== null) {
          throw new PaymentManagementError(
            `Resident ${residentId} already has a recorded monthly rent amount to carry forward.`,
            400,
          );
        }
      }

      const records = [];

      for (const resident of residents) {
        const existing = existingRecords.get(resident.residentId);
        if (existing) {
          continue;
        }

        const carriedRent = carriedRents.get(resident.residentId);
        let rentAmount = carriedRent;
        if (carriedRent === null) {
          rentAmount = rentAmounts.get(resident.residentId);
          if (rentAmount === undefined) {
            throw new PaymentManagementError(
              `Enter the monthly rent for Resident ${resident.residentId} before initializing this month.`,
              400,
            );
          }
        }

        records.push({
          residentId: resident.residentId,
          billingMonth,
          rentAmount,
          dueDate: getPaymentDueDate(billingMonth),
        });
      }

      repository.initializeMonth({
        records,
        recordedAt: getTimestamp(now),
      });
      return getMonthData(repository, residents, billingMonth).residents
        .map(({ paymentRecord }) => paymentRecord)
        .filter((paymentRecord) => paymentRecord !== null);
    },

    markPaid(residentIdInput, monthInput, data) {
      let billingMonth;
      try {
        billingMonth = validateBillingMonth(monthInput);
      } catch (error) {
        throw new PaymentManagementError(error.message, 400);
      }
      const residentId = validateResidentId(residentIdInput);
      ensureObject(data, 'Mark as Paid confirmation');
      if (Object.keys(data).some((key) => key !== 'confirmed')) {
        throw new PaymentManagementError('Mark as Paid does not accept a payment amount or other payment fields.', 400);
      }
      if (data.confirmed !== true) {
        throw new PaymentManagementError('Confirm Mark as Paid before recording the payment.', 400);
      }

      if (!residentManagement.getResidentById(residentId)) {
        throw new PaymentManagementError('Resident not found.', 404);
      }
      const existing = repository.getPaymentRecord(residentId, billingMonth);
      if (!existing) {
        throw new PaymentManagementError('Payment Record not found for this Resident and month.', 404);
      }
      if (existing.status === 'Paid') {
        throw new PaymentManagementError('This month is already Paid and cannot be marked again.', 409);
      }

      const timestamp = getTimestamp(now);
      const result = repository.markPaid({
        residentId,
        billingMonth,
        paymentDate: new Date(timestamp).toISOString().slice(0, 10),
        recordedAt: timestamp,
      });
      if (!result) {
        throw new PaymentManagementError('Payment Record not found for this Resident and month.', 404);
      }
      if (result.duplicate) {
        throw new PaymentManagementError('This month is already Paid and cannot be marked again.', 409);
      }
      return toPaymentRecord(result.paymentRecord);
    },
  };
}
