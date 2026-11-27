import {
  isCheckoutBeforeCheckIn,
  normalizeVisitorHistoryDate,
  normalizeRequiredVisitorText,
  normalizeVisitorRecordId,
  parseStoredVisitorTimestamp,
  validateVisitorTimestamp,
} from '../business-rules/visitor-rules.js';

// FR-14, AC-14.1–14.3, AC-14.7–14.8, BR-06: Visitor Log use cases.
export class VisitorLogError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'VisitorLogError';
    this.status = status;
  }
}

function toVisitorRecord(row) {
  if (!row) {
    return null;
  }
  return {
    visitorRecordId: row.visitor_record_id,
    visitorName: row.visitor_name,
    residentId: row.resident_id,
    purpose: row.purpose,
    checkInTime: row.check_in_time,
    checkOutTime: row.check_out_time,
  };
}

function ensureObject(data, label) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new VisitorLogError(`${label} must be sent as an object.`, 400);
  }
}

function validateVisitorText(value, label) {
  try {
    return normalizeRequiredVisitorText(value, label);
  } catch (error) {
    throw new VisitorLogError(error.message, 400);
  }
}

function validateRecordId(value) {
  try {
    return normalizeVisitorRecordId(value);
  } catch (error) {
    throw new VisitorLogError(error.message, 400);
  }
}

function getTimestamp(now) {
  return validateVisitorTimestamp(now());
}

function confirmActiveResident(residentManagement, residentId) {
  const resident = residentManagement.getResidentById(residentId);
  if (!resident) {
    throw new VisitorLogError('Resident ID was not found.', 400);
  }
  if (resident.residentId !== residentId) {
    throw new Error('Resident Management returned a different Resident ID.');
  }
  if (resident.status === 'Departed') {
    throw new VisitorLogError('A Departed Resident cannot receive visitors.', 400);
  }
  if (resident.status !== 'Active') {
    throw new Error('Resident Management returned an invalid Resident Status.');
  }
}

// FR-14, AC-14.1–14.3, AC-14.7–14.8: Visitor Log depends only on Resident Management's public lookup.
export function createVisitorService({ repository, residentManagement, now = Date.now }) {
  if (!repository || typeof repository.getVisitorRecord !== 'function') {
    throw new TypeError('Visitor Log requires its own Visitor Record repository.');
  }
  if (!residentManagement || typeof residentManagement.getResidentById !== 'function') {
    throw new TypeError('Visitor Log requires Resident Management’s public getResidentById interface.');
  }

  return {
    listActiveVisitors() {
      return repository.listActiveVisitors().map(toVisitorRecord);
    },

    // FR-14, AC-14.4–14.6: Search existing Visitor Record history without Resident or Payment data access.
    searchVisitorHistory(filters) {
      ensureObject(filters, 'Visitor history filters');
      const allowedFields = ['date', 'residentId'];
      if (Object.keys(filters).some((field) => !allowedFields.includes(field))) {
        throw new VisitorLogError('Only Date or Resident ID are accepted as history filters.', 400);
      }
      const hasDate = Object.prototype.hasOwnProperty.call(filters, 'date');
      const hasResidentId = Object.prototype.hasOwnProperty.call(filters, 'residentId');
      if (hasDate === hasResidentId) {
        throw new VisitorLogError('Provide exactly one history filter: Date or Resident ID.', 400);
      }
      if (hasDate) {
        let date;
        try {
          date = normalizeVisitorHistoryDate(filters.date);
        } catch (error) {
          throw new VisitorLogError(error.message, 400);
        }
        return repository.searchVisitorHistoryByDate(date).map(toVisitorRecord);
      }

      let residentId;
      try {
        residentId = normalizeRequiredVisitorText(filters.residentId, 'Resident ID');
      } catch (error) {
        throw new VisitorLogError(error.message, 400);
      }
      return repository.searchVisitorHistoryByResidentId(residentId).map(toVisitorRecord);
    },

    checkIn(data) {
      ensureObject(data, 'Visitor details');
      const allowedFields = ['visitorName', 'residentId', 'purpose'];
      if (Object.keys(data).some((field) => !allowedFields.includes(field))) {
        throw new VisitorLogError('Only Visitor Name, Resident ID, and Purpose are accepted for check-in.', 400);
      }

      const visitorName = validateVisitorText(data.visitorName, 'Visitor Name');
      const residentId = validateVisitorText(data.residentId, 'Resident ID');
      const purpose = validateVisitorText(data.purpose, 'Purpose');
      confirmActiveResident(residentManagement, residentId);

      if (repository.hasActiveVisit(visitorName, residentId)) {
        throw new VisitorLogError(
          'This visitor already has an active visit for this Resident. Check out the existing visit first.',
          409,
        );
      }

      const recordedAt = getTimestamp(now);
      return toVisitorRecord(repository.saveCheckIn({
        visitorName,
        residentId,
        purpose,
        checkInTime: new Date(recordedAt).toISOString(),
        recordedAt,
      }));
    },

    checkOut(visitorRecordIdInput, data = {}) {
      ensureObject(data, 'Check-out details');
      if (Object.keys(data).length > 0) {
        throw new VisitorLogError('Check-out does not accept additional fields.', 400);
      }

      const visitorRecordId = validateRecordId(visitorRecordIdInput);
      const existing = repository.getVisitorRecord(visitorRecordId);
      if (!existing) {
        throw new VisitorLogError('Visitor Record not found.', 404);
      }
      if (existing.check_out_time !== null) {
        throw new VisitorLogError('This Visitor Record is already checked out.', 409);
      }

      const recordedAt = getTimestamp(now);
      const checkInTimestamp = parseStoredVisitorTimestamp(existing.check_in_time);
      if (isCheckoutBeforeCheckIn(checkInTimestamp, recordedAt)) {
        throw new VisitorLogError('Check-out time cannot be earlier than check-in time.', 400);
      }

      const saved = repository.saveCheckOut({
        visitorRecordId,
        checkOutTime: new Date(recordedAt).toISOString(),
        recordedAt,
      });
      if (!saved) {
        const latest = repository.getVisitorRecord(visitorRecordId);
        if (!latest) {
          throw new VisitorLogError('Visitor Record not found.', 404);
        }
        throw new VisitorLogError('This Visitor Record is already checked out.', 409);
      }
      return toVisitorRecord(saved);
    },
  };
}
