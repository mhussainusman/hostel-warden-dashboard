import { createResidentService, ResidentManagementError } from './application-logic/resident-service.js';
import { createResidentRepository } from './data-access/resident-repository.js';

function sendError(error, response, next) {
  if (error instanceof ResidentManagementError) {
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

// FR-10, AC-10.1–10.2: Resident Management public interface; routes are registered by the root composition.
export function createResidentManagement({ databasePath, roomManagement, now } = {}) {
  const repository = createResidentRepository({ databasePath });
  let service;
  try {
    service = createResidentService({ repository, roomManagement, now });
  } catch (error) {
    repository.close();
    throw error;
  }

  return {
    close() {
      repository.close();
    },

    createResident: createHandler((request, response) => {
      response.status(201).json(service.createResident(request.body));
    }),

    findResident: createHandler((request, response) => {
      const resident = service.findResident(request.params.residentId);
      if (!resident) {
        response.status(404).json({ error: 'Resident not found.' });
        return;
      }
      response.json(resident);
    }),

    updateResident: createHandler((request, response) => {
      response.json(service.updateResident(request.params.residentId, request.body));
    }),

    markDeparted: createHandler((request, response) => {
      response.json(service.markDeparted(request.params.residentId));
    }),

    transferResident: createHandler((request, response) => {
      response.json(service.transferResident(request.params.residentId, request.body));
    }),

    getResidentById(residentId) {
      return service.findResident(residentId);
    },

    listResidents() {
      return service.listResidents();
    },

    listActiveResidents() {
      return service.listActiveResidents();
    },

    getDashboardSummary() {
      return service.getDashboardSummary();
    },

    listResidentsByRoomId(roomId) {
      return service.listResidentsByRoomId(roomId);
    },
  };
}
