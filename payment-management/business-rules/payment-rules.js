// FR-09, FR-12: Payment Management validates billing months and monthly rent amounts.
export function validateBillingMonth(value) {
  if (typeof value !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) {
    throw new Error('Choose a valid billing month in YYYY-MM format.');
  }
  return value;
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
