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

function normalizeOptionalRoomId(value) {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  try {
    return normalizeResidentText(value, 'Room ID');
  } catch (error) {
    throw new ResidentManagementError(error.message, 400);
  }
}

function validateTransferRoomId(value) {
  try {
    return normalizeResidentText(value, 'Room ID');
  } catch (error) {
    throw new ResidentManagementError(error.message, 400);
  }
}

function confirmRoomCapacity(roomManagement, roomId) {
  const room = roomManagement.getRoomCapacity(roomId);
  if (!room) {
    throw new ResidentManagementError('Room ID was not found. Choose an existing Room.', 400);
  }
  if (room.roomId !== roomId || !Number.isSafeInteger(room.capacity) || room.capacity !== 4) {
    throw new Error('Room Management returned an invalid Room ID/capacity confirmation.');
  }
  return room.capacity;
}

function ensureRoomHasCapacity(repository, roomId, capacity, excludedResidentId = null) {
  const activeResidentCount = repository.listResidentsByRoomId(roomId).filter(
    (resident) => resident.status === 'Active' && resident.resident_id !== excludedResidentId,
  ).length;
  if (activeResidentCount >= capacity) {
    throw new ResidentManagementError(
      `Room ${roomId} is full. A Room can have no more than ${capacity} Active Residents.`,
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
export function createResidentService({ repository, roomManagement, now = Date.now }) {
  if (!roomManagement || typeof roomManagement.getRoomCapacity !== 'function') {
    throw new TypeError('Resident Management requires Room Management’s public getRoomCapacity interface.');
  }

  return {
    createResident(data) {
      ensureObject(data);
      if (Object.prototype.hasOwnProperty.call(data, 'status')) {
        throw new ResidentManagementError('A new Resident is always Active.', 400);
      }
      const allowedFields = ['residentId', 'fullName', 'roomId', 'joinDate', 'securityDeposit'];
      if (Object.keys(data).some((field) => !allowedFields.includes(field))) {
        throw new ResidentManagementError('One or more Resident fields are not supported.', 400);
      }

      const residentId = validateResidentId(data.residentId);
      const residentFields = validateResidentFields(data);
      const roomId = normalizeOptionalRoomId(data.roomId);
      if (roomId !== null) {
        const capacity = confirmRoomCapacity(roomManagement, roomId);
        ensureRoomHasCapacity(repository, roomId, capacity);
      }
      try {
        return toResident(repository.createResident({
          residentId,
          roomId,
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
      const editableFields = ['fullName', 'joinDate', 'securityDeposit'];
      const providedFields = Object.keys(data);
      if (providedFields.some((field) => !editableFields.includes(field))) {
        throw new ResidentManagementError(
          'Only Full Name, Join Date, and Security Deposit can be updated here. Use the transfer action to change Room ID or the departure action to change Resident Status.',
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

    transferResident(residentIdInput, data) {
      ensureObject(data);
      if (Object.keys(data).some((field) => field !== 'roomId')) {
        throw new ResidentManagementError('Only the destination Room ID is accepted for assignment or transfer.', 400);
      }

      const residentId = validateResidentId(residentIdInput);
      const roomId = validateTransferRoomId(data.roomId);
      const resident = repository.getResident(residentId);
      if (!resident) {
        throw new ResidentManagementError('Resident not found.', 404);
      }
      if (resident.status !== 'Active') {
        throw new ResidentManagementError('A Departed Resident cannot be assigned or transferred to a Room.', 409);
      }
      if (resident.room_id === roomId) {
        throw new ResidentManagementError('This Resident is already assigned to that Room.', 409);
      }

      const capacity = confirmRoomCapacity(roomManagement, roomId);
      ensureRoomHasCapacity(repository, roomId, capacity, residentId);
      const action = resident.room_id === null ? `Assigned to Room ${roomId}` : `Transferred to Room ${roomId}`;
      const updatedResident = repository.saveRoomChange({
        residentId,
        roomId,
        action,
        recordedAt: now(),
      });
      if (!updatedResident) {
        throw new ResidentManagementError('Resident is no longer Active and could not be assigned.', 409);
      }
      return toResident(updatedResident);
    },

    listResidents() {
      return repository.listResidents().map(toResident);
    },

    listActiveResidents() {
      return repository.listActiveResidents().map(toResident);
    },

    // FR-01–03: Resident Management supplies its Active Resident count and list.
    getDashboardSummary() {
      const activeResidents = this.listActiveResidents();
      return { activeResidentCount: activeResidents.length, activeResidents };
    },

    listResidentsByRoomId(roomId) {
      return repository.listResidentsByRoomId(roomId).map(toResident);
    },
  };
}
