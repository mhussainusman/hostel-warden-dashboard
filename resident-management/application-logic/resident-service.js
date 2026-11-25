import {
  normalizeResidentText,
  validateJoinDate,
  validateSecurityDeposit,
} from '../business-rules/resident-rules.js';

// FR-10, AC-10.1–10.2: Resident Management use cases and public read queries.
export class ResidentManagementError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ResidentManagementError';
    this.status = status;
  }
}

function toResident(row) {
  if (!row) {
    return null;
  }

  return {
    residentId: row.resident_id,
    fullName: row.full_name,
    roomId: row.room_id,
    joinDate: row.join_date,
    securityDeposit: row.security_deposit,
    status: row.status,
  };
}

function validateResidentId(value) {
  try {
    return normalizeResidentText(value, 'Resident ID');
  } catch (error) {
    throw new ResidentManagementError(error.message, 400);
  }
}

function validateResidentFields({ fullName, joinDate, securityDeposit }) {
  try {
    return {
      fullName: normalizeResidentText(fullName, 'Full Name'),
      joinDate: validateJoinDate(joinDate),
      securityDeposit: validateSecurityDeposit(securityDeposit),
    };
  } catch (error) {
    throw new ResidentManagementError(error.message, 400);
  }
}

function rejectRoomAssignment(data) {
  if (
    Object.prototype.hasOwnProperty.call(data, 'roomId')
    || Object.prototype.hasOwnProperty.call(data, 'room_id')
  ) {
    throw new ResidentManagementError(
      'Room assignment and transfer require Room Management confirmation and are not available in this S02 scope.',
      409,
    );
  }
}

function ensureObject(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new ResidentManagementError('Resident details must be sent as an object.', 400);
  }
}

function isDuplicateResidentId(error) {
  return error.code === 'SQLITE_CONSTRAINT_PRIMARYKEY' || error.code === 'SQLITE_CONSTRAINT_UNIQUE';
}

// FR-10, AC-10.1–10.2: Creates use cases over Resident-owned persistence.
export function createResidentService({ repository, now = Date.now }) {
  return {
    createResident(data) {
      ensureObject(data);
      rejectRoomAssignment(data);
      if (Object.prototype.hasOwnProperty.call(data, 'status')) {
        throw new ResidentManagementError('A new Resident is always Active.', 400);
      }

      const residentId = validateResidentId(data.residentId);
      const residentFields = validateResidentFields(data);
      try {
        return toResident(repository.createResident({
          residentId,
          ...residentFields,
          recordedAt: now(),
        }));
      } catch (error) {
        if (isDuplicateResidentId(error)) {
          throw new ResidentManagementError('That Resident ID already exists.', 409);
        }
        throw error;
      }
    },

    findResident(residentIdInput) {
      return toResident(repository.getResident(validateResidentId(residentIdInput)));
    },

    updateResident(residentIdInput, data) {
      ensureObject(data);
      rejectRoomAssignment(data);
      const editableFields = ['fullName', 'joinDate', 'securityDeposit'];
      const providedFields = Object.keys(data);
      if (providedFields.some((field) => !editableFields.includes(field))) {
        throw new ResidentManagementError(
          'Only Full Name, Join Date, and Security Deposit can be updated here. Use the departure action to change Resident Status.',
          400,
        );
      }
      if (providedFields.length === 0) {
        throw new ResidentManagementError('Provide at least one Resident field to update.', 400);
      }

      const residentId = validateResidentId(residentIdInput);
      const currentResident = repository.getResident(residentId);
      if (!currentResident) {
        throw new ResidentManagementError('Resident not found.', 404);
      }

      const mergedFields = validateResidentFields({
        fullName: data.fullName === undefined ? currentResident.full_name : data.fullName,
        joinDate: data.joinDate === undefined ? currentResident.join_date : data.joinDate,
        securityDeposit: data.securityDeposit === undefined
          ? currentResident.security_deposit
          : data.securityDeposit,
      });
      return toResident(repository.saveResidentUpdate({
        residentId,
        ...mergedFields,
        recordedAt: now(),
      }));
    },

    markDeparted(residentIdInput) {
      const residentId = validateResidentId(residentIdInput);
      const resident = repository.getResident(residentId);
      if (!resident) {
        throw new ResidentManagementError('Resident not found.', 404);
      }
      if (resident.status === 'Departed') {
        throw new ResidentManagementError('This Resident is already Departed.', 409);
      }

      return toResident(repository.saveDeparture({ residentId, recordedAt: now() }));
    },

    transferResident() {
      throw new ResidentManagementError(
        'Room assignment and transfer require Room Management confirmation and are not available in this S02 scope.',
        409,
      );
    },

    listResidents() {
      return repository.listResidents().map(toResident);
    },

    listActiveResidents() {
      return repository.listActiveResidents().map(toResident);
    },

    listResidentsByRoomId(roomId) {
      return repository.listResidentsByRoomId(roomId).map(toResident);
    },
  };
}
