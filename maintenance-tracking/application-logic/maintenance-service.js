import {
  formatIsoDate,
  normalizeMaintenanceRoomId,
  normalizeMaintenanceStatus,
  normalizeReportedIssue,
  validateReportingDate,
  validateResolutionDate,
  validateStatusChange,
} from '../business-rules/maintenance-rules.js';

// FR-15, BR-07: Maintenance Tracking application logic owns status transitions.
export class MaintenanceTrackingError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'MaintenanceTrackingError';
    this.status = status;
  }
}

function ensureObject(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new MaintenanceTrackingError('Maintenance record details must be sent as an object.', 400);
  }
}

function toRecord(row) {
  if (!row) {
    return null;
  }
  return {
    maintenanceRecordId: row.maintenance_record_id,
    roomId: row.room_id,
    reportedIssue: row.reported_issue,
    reportingDate: row.reporting_date,
    maintenanceStatus: row.maintenance_status,
    resolutionDate: row.resolution_date,
  };
}

function mapValidationError(operation) {
  try {
    return operation();
  } catch (error) {
    throw new MaintenanceTrackingError(error.message, 400);
  }
}

// FR-15: Room existence is confirmed through Room Management's public interface.
export function createMaintenanceService({ repository, roomManagement, now = Date.now }) {
  if (!roomManagement || typeof roomManagement.getRoomCapacity !== 'function') {
    throw new TypeError('Maintenance Tracking requires Room Management’s public getRoomCapacity interface.');
  }

  function confirmRoom(roomIdInput) {
    const roomId = mapValidationError(() => normalizeMaintenanceRoomId(roomIdInput));
    if (!roomManagement.getRoomCapacity(roomId)) {
      throw new MaintenanceTrackingError('Room ID was not found.', 400);
    }
    return roomId;
  }

  return {
    createRecord(data) {
      ensureObject(data);
      const providedFields = Object.keys(data);
      if (providedFields.some((field) =>
        !['roomId', 'reportedIssue', 'reportingDate', 'maintenanceStatus', 'resolutionDate'].includes(field))) {
        throw new MaintenanceTrackingError(
          'Only Room ID, Reported Issue, Reporting Date, Maintenance Status, and Resolution Date are accepted.',
          400,
        );
      }

      const roomId = confirmRoom(data.roomId);
      const reportedIssue = mapValidationError(() => normalizeReportedIssue(data.reportedIssue));
      const reportingDate = mapValidationError(() => validateReportingDate(data.reportingDate));
      const maintenanceStatus = mapValidationError(() => normalizeMaintenanceStatus(data.maintenanceStatus));
      const today = formatIsoDate(now());

      let resolutionDate = null;
      if (maintenanceStatus === 'Resolved') {
        resolutionDate = mapValidationError(() =>
          validateResolutionDate(data.resolutionDate, reportingDate, today));
      }

      return toRecord(repository.createRecord({
        roomId,
        reportedIssue,
        reportingDate,
        maintenanceStatus,
        resolutionDate,
        recordedAt: now(),
      }));
    },

    updateStatus(maintenanceRecordIdInput, data) {
      ensureObject(data);
      const providedFields = Object.keys(data);
      if (providedFields.some((field) => field !== 'maintenanceStatus' && field !== 'resolutionDate')) {
        throw new MaintenanceTrackingError(
          'Only Maintenance Status and Resolution Date are accepted for status updates.',
          400,
        );
      }

      const maintenanceRecordId = Number(maintenanceRecordIdInput);
      if (!Number.isInteger(maintenanceRecordId) || maintenanceRecordId < 1) {
        throw new MaintenanceTrackingError('Maintenance Record ID is invalid.', 400);
      }
      const current = repository.getRecord(maintenanceRecordId);
      if (!current) {
        throw new MaintenanceTrackingError('Maintenance Record not found.', 404);
      }

      const maintenanceStatus = mapValidationError(() =>
        normalizeMaintenanceStatus(data.maintenanceStatus));
      mapValidationError(() => validateStatusChange(current.maintenance_status, maintenanceStatus));
      const today = formatIsoDate(now());
      let resolutionDate = null;
      if (maintenanceStatus === 'Resolved') {
        resolutionDate = mapValidationError(() =>
          validateResolutionDate(data.resolutionDate, current.reporting_date, today));
      }

      return toRecord(repository.updateStatus({
        maintenanceRecordId,
        maintenanceStatus,
        resolutionDate,
        recordedAt: now(),
      }));
    },

    getRecord(maintenanceRecordIdInput) {
      const maintenanceRecordId = Number(maintenanceRecordIdInput);
      if (!Number.isInteger(maintenanceRecordId) || maintenanceRecordId < 1) {
        throw new MaintenanceTrackingError('Maintenance Record ID is invalid.', 400);
      }
      return toRecord(repository.getRecord(maintenanceRecordId));
    },

    listRecords() {
      return repository.listRecords().map(toRecord);
    },

    listRecordsByRoomId(roomIdInput) {
      const roomId = mapValidationError(() => normalizeMaintenanceRoomId(roomIdInput));
      if (!roomManagement.getRoomCapacity(roomId)) {
        throw new MaintenanceTrackingError('Room not found.', 404);
      }
      return repository.listRecordsByRoomId(roomId).map(toRecord);
    },
  };
}
