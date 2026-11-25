const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

// FR-07, FR-08, FR-09, FR-12: Payment Management owns the rent settlement, grace period, and late-fee rules.
export const PAYMENT_GRACE_PERIOD_DAYS = 7;
export const PAYMENT_LATE_FEE_PER_DAY = 500;
const PAYMENT_DUE_DAY = 7;

export function validateBillingMonth(value) {
  if (typeof value !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) {
    throw new Error('Choose a valid billing month in YYYY-MM format.');
  }
  return value;
}

export function getPaymentDueDate(billingMonth) {
  return `${validateBillingMonth(billingMonth)}-${String(PAYMENT_DUE_DAY).padStart(2, '0')}`;
}

export function validateMonthlyRentAmount(value) {
  const amountText = typeof value === 'number' ? String(value) : value;
  if (typeof amountText !== 'string' || !/^[1-9]\d*$/.test(amountText)) {
    throw new Error('Monthly rent must be a positive whole-number amount.');
  }

  const amount = Number(amountText);
  if (!Number.isSafeInteger(amount)) {
    throw new Error('Monthly rent must be a positive whole-number amount.');
  }
  return amount;
}

function parseUtcDate(value, label) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`${label} must be a valid YYYY-MM-DD date.`);
  }
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== value) {
    throw new Error(`${label} must be a valid YYYY-MM-DD date.`);
  }
  return timestamp;
}

export function getGracePeriodEndDate(dueDate) {
  const timestamp = parseUtcDate(dueDate, 'Due date');
  return new Date(timestamp + PAYMENT_GRACE_PERIOD_DAYS * DAY_IN_MILLISECONDS)
    .toISOString()
    .slice(0, 10);
}

export function calculateLateFee({ status, dueDate, currentDate }) {
  if (status === 'Paid') {
    return 0;
  }
  if (status !== 'Unpaid') {
    throw new Error('Payment Management received an invalid Payment Status.');
  }

  const dueTimestamp = parseUtcDate(dueDate, 'Due date');
  const currentTimestamp = parseUtcDate(currentDate, 'Current date');
  const daysAfterDueDate = Math.floor((currentTimestamp - dueTimestamp) / DAY_IN_MILLISECONDS);
  const lateDays = Math.max(0, daysAfterDueDate - PAYMENT_GRACE_PERIOD_DAYS);
  return lateDays * PAYMENT_LATE_FEE_PER_DAY;
}
