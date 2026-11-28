// FR-15, BR-07: Maintenance Tracking validates only Maintenance Record fields.
export const MAINTENANCE_STATUSES = ['Pending', 'In Progress', 'Resolved'];

function normalizeText(value, fieldName) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${fieldName} is required.`);
  }
  return value.trim();
}

export function normalizeMaintenanceRoomId(value) {
  return normalizeText(value, 'Room ID');
}

export function normalizeReportedIssue(value) {
  return normalizeText(value, 'Reported issue');
}

export function normalizeMaintenanceStatus(value) {
  if (typeof value !== 'string' || !MAINTENANCE_STATUSES.includes(value)) {
    throw new Error('Maintenance Status must be Pending, In Progress, or Resolved.');
  }
  return value;
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

export function formatIsoDate(timestamp) {
  return new Date(timestamp).toISOString().slice(0, 10);
}

export function validateReportingDate(value) {
  if (!isValidIsoDate(value)) {
    throw new Error('Reporting date must be a valid YYYY-MM-DD date.');
  }
  return value;
}

export function validateResolutionDate(value, reportingDate, today) {
  if (!isValidIsoDate(value)) {
    throw new Error('Resolution date is required for Resolved and must be a valid YYYY-MM-DD date.');
  }
  if (value < reportingDate) {
    throw new Error('Resolution date cannot be earlier than the reporting date.');
  }
  if (value > today) {
    throw new Error('Resolution date cannot be in the future.');
  }
  return value;
}

// FR-15, AC-15.7: A Resolved record changes only by being reopened to In Progress.
export function validateStatusChange(currentStatus, nextStatus) {
  if (currentStatus === 'Resolved' && nextStatus !== 'In Progress') {
    throw new Error('A Resolved record can only be reopened to In Progress.');
  }
  return nextStatus;
}
