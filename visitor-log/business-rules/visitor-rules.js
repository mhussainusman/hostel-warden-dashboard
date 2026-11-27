// FR-14, BR-06: Visitor Log input and timestamp rules.
export function normalizeRequiredVisitorText(value, label) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${label} is required.`);
  }
  return value.trim();
}

// FR-14, AC-14.4: Visitor history date filters use an ISO calendar date.
export function normalizeVisitorHistoryDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error('Date must use YYYY-MM-DD format.');
  }
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== value) {
    throw new Error('Date must be a valid calendar date.');
  }
  return value;
}

export function normalizeVisitorRecordId(value) {
  const recordId = typeof value === 'string' ? value.trim() : value;
  if (
    (typeof recordId !== 'string' && typeof recordId !== 'number')
    || !/^[1-9]\d*$/.test(String(recordId))
    || !Number.isSafeInteger(Number(recordId))
  ) {
    throw new Error('Choose a valid Visitor Record.');
  }
  return Number(recordId);
}

export function validateVisitorTimestamp(timestamp) {
  if (!Number.isSafeInteger(timestamp) || !Number.isFinite(new Date(timestamp).getTime())) {
    throw new Error('Visitor Log received an invalid current time.');
  }
  return timestamp;
}

export function parseStoredVisitorTimestamp(value) {
  if (typeof value !== 'string') {
    throw new Error('Visitor Log storage contains an invalid timestamp.');
  }
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString() !== value) {
    throw new Error('Visitor Log storage contains an invalid timestamp.');
  }
  return timestamp;
}

export function isCheckoutBeforeCheckIn(checkInTime, checkOutTime) {
  return checkOutTime < checkInTime;
}
