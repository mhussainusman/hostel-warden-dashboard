import { createRoomService, RoomManagementError } from './application-logic/room-service.js';
import { createRoomRepository } from './data-access/room-repository.js';

function sendError(error, response, next) {
  if (error instanceof RoomManagementError) {
    response.status(error.status).json({ error: error.message });
    return;
  }
  next(error);
}

function createHandler(handler) {
  return async (request, response, next) => {
    try {
      await handler(request, response);
    } catch (error) {
      sendError(error, response, next);
    }
  };
}

// FR-04, FR-05, FR-11, FR-16: Room Management public interface; routes are registered by the root composition.
export function createRoomManagement({ databasePath, residentManagement, paymentManagement, now } = {}) {
  const repository = createRoomRepository({ databasePath });
  let service;
  try {
    service = createRoomService({ repository, residentManagement, paymentManagement, now });
  } catch (error) {
    repository.close();
    throw error;
  }

  return {
    close() {
      repository.close();
    },

    listRooms: createHandler((request, response) => {
      response.json(service.listRooms());
    }),

    getDashboardRoomSummary() {
      return service.getDashboardRoomSummary();
    },

    getRoomDetails: createHandler((request, response) => {
      const room = service.getRoomDetails(request.params.roomId);
      if (!room) {
        response.status(404).json({ error: 'Room not found.' });
        return;
      }
      response.json(room);
    }),

    createRoom: createHandler((request, response) => {
      response.status(201).json(service.createRoom(request.body));
    }),

    updateRoom: createHandler((request, response) => {
      response.json(service.updateRoom(request.params.roomId, request.body));
    }),

    getRoomCapacity(roomId) {
      return service.getRoomCapacity(roomId);
    },

    // FR-16, Conversation 12: Report Export reads the Room Number from Room Management.
    getRoomNumber(roomId) {
      return service.getRoomNumber(roomId);
    },
  };
}
