import { validateBillingMonth, validateMonthlyRentAmount } from '../business-rules/payment-rules.js';

// FR-09, FR-12: Payment Management use cases use Payment-owned storage and Resident Management's interface.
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

  return {
    getMonth(monthInput) {
      let billingMonth;
      try {
        billingMonth = validateBillingMonth(monthInput);
      } catch (error) {
        throw new PaymentManagementError(error.message, 400);
      }
      return getMonthData(repository, getActiveResidents(residentManagement), billingMonth);
    },

    initializeMonth(monthInput, data) {
      let billingMonth;
      try {
        billingMonth = validateBillingMonth(monthInput);
      } catch (error) {
        throw new PaymentManagementError(error.message, 400);
      }
      const rentAmounts = parseRentAmounts(data);
      const residents = getActiveResidents(residentManagement);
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
          dueDate: `${billingMonth}-07`,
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
