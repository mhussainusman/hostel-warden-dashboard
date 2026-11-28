import {
  ROOM_CAPACITY,
  normalizeRoomField,
  validateRoomFields,
  validateRoomUpdate,
} from '../business-rules/room-rules.js';

// FR-04, FR-05, FR-11: Room Management map/details and calculated Room Status.
export class RoomManagementError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'RoomManagementError';
    this.status = status;
  }
}

function toRoom(row, activeResidents) {
  const residentCount = activeResidents.filter(
    (resident) => resident.status === 'Active' && resident.roomId === row.room_id,
  ).length;
  return {
    roomId: row.room_id,
    floor: row.floor,
    capacity: row.capacity,
    roomStatus: residentCount > 0 ? 'Occupied' : 'Vacant',
  };
}

function toRoomDetails(row, residents) {
  return {
    ...toRoom(row, residents),
    residents: residents
      .filter((resident) => resident.roomId === row.room_id)
      .map((resident) => ({
        residentId: resident.residentId,
        fullName: resident.fullName,
        status: resident.status,
        joinDate: resident.joinDate,
        securityDeposit: resident.securityDeposit,
      })),
  };
}

function ensureObject(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new RoomManagementError('Room details must be sent as an object.', 400);
  }
}

function validateRoomId(value) {
  try {
    return normalizeRoomField(value, 'Room ID');
  } catch (error) {
    throw new RoomManagementError(error.message, 400);
  }
}

function mapValidationError(operation) {
  try {
    return operation();
  } catch (error) {
    throw new RoomManagementError(error.message, 400);
  }
}

function isDuplicateRoomId(error) {
  return error.code === 'SQLITE_CONSTRAINT_PRIMARYKEY' || error.code === 'SQLITE_CONSTRAINT_UNIQUE';
}

// FR-11: Room Status uses Resident Management's public residents-by-Room query.
export function createRoomService({ repository, residentManagement, paymentManagement, now = Date.now }) {
  if (!residentManagement || typeof residentManagement.listResidentsByRoomId !== 'function') {
    throw new TypeError('Room Management requires Resident Management’s public listResidentsByRoomId interface.');
  }

  // FR-05, MF-05, Conversation 6, NFR-04: Payment Status is shown per Resident and never sets Room Status.
  function addPaymentStatuses(details) {
    if (!paymentManagement) {
      return details;
    }
    const { month, statuses } = paymentManagement.getCurrentPaymentStatuses(
      details.residents.filter(({ status }) => status === 'Active').map(({ residentId }) => residentId),
    );
    const statusById = new Map(statuses.map(({ residentId, status }) => [residentId, status]));
    return {
      ...details,
      paymentMonth: month,
      residents: details.residents.map((resident) => ({
        ...resident,
        paymentStatus: statusById.get(resident.residentId) ?? null,
      })),
    };
  }

  return {
    listRooms() {
      return repository.listRooms().map((room) => (
        toRoom(room, residentManagement.listResidentsByRoomId(room.room_id))
      ));
    },

    // FR-01–03: Room Management supplies counts from its calculated Room Status values.
    getDashboardRoomSummary() {
      const rooms = this.listRooms();
      return {
        occupiedRoomCount: rooms.filter((room) => room.roomStatus === 'Occupied').length,
        vacantRoomCount: rooms.filter((room) => room.roomStatus === 'Vacant').length,
      };
    },

    getRoomDetails(roomIdInput) {
      const roomId = validateRoomId(roomIdInput);
      const room = repository.getRoom(roomId);
      if (!room) {
        return null;
      }

      return addPaymentStatuses(toRoomDetails(room, residentManagement.listResidentsByRoomId(roomId)));
    },

    createRoom(data) {
      ensureObject(data);
      const fields = mapValidationError(() => validateRoomFields(data));
      const providedFields = Object.keys(data);
      if (providedFields.some((field) => !['roomId', 'floor', 'capacity'].includes(field))) {
        throw new RoomManagementError('Only Room ID, Floor, and the fixed capacity are accepted.', 400);
      }
      if (data.capacity !== undefined && data.capacity !== ROOM_CAPACITY) {
        throw new RoomManagementError('Every Room has a fixed capacity of 4 beds.', 400);
      }

      try {
        const residentsInRoom = residentManagement.listResidentsByRoomId(fields.roomId);
        return toRoom(
          repository.createRoom({ ...fields, recordedAt: now() }),
          residentsInRoom,
        );
      } catch (error) {
        if (isDuplicateRoomId(error)) {
          throw new RoomManagementError('That Room ID already exists.', 409);
        }
        throw error;
      }
    },

    updateRoom(roomIdInput, data) {
      ensureObject(data);
      const roomId = validateRoomId(roomIdInput);
      const fields = mapValidationError(() => validateRoomUpdate(data));
      const currentRoom = repository.getRoom(roomId);
      if (!currentRoom) {
        throw new RoomManagementError('Room not found.', 404);
      }

      const residentsInRoom = residentManagement.listResidentsByRoomId(roomId);
      const updatedRoom = repository.saveRoomUpdate({
        roomId,
        ...fields,
        recordedAt: now(),
      });
      return toRoom(updatedRoom, residentsInRoom);
    },

    getRoomCapacity(roomIdInput) {
      const roomId = validateRoomId(roomIdInput);
      const room = repository.getRoom(roomId);
      return room ? { roomId: room.room_id, capacity: room.capacity } : null;
    },

    // FR-16, Conversation 12: Room Management supplies its Room ID as the report's Room Number.
    getRoomNumber(roomIdInput) {
      const roomId = validateRoomId(roomIdInput);
      const room = repository.getRoom(roomId);
      return room ? room.room_id : null;
    },
  };
}
