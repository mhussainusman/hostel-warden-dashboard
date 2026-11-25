// FR-10, AC-10.1–10.2: Resident input and status rules.
export function normalizeResidentText(value, label) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new TypeError(`${label} is required.`);
  }
  return value.trim();
}

export function validateJoinDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new TypeError('Join Date must be a valid date in YYYY-MM-DD format.');
  }

  const [year, month, day] = value.split('-').map(Number);
  const parsedDate = new Date(Date.UTC(year, month - 1, day));
  if (year < 1 || parsedDate.toISOString().slice(0, 10) !== value) {
    throw new TypeError('Join Date must be a valid date in YYYY-MM-DD format.');
  }
  return value;
}

export function validateSecurityDeposit(value) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new TypeError('Security Deposit must be a non-negative whole-number amount.');
  }
  return value;
}
