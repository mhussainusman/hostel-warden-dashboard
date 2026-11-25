import {
  createMaintenanceService,
  MaintenanceTrackingError,
} from './application-logic/maintenance-service.js';
import { createMaintenanceRepository } from './data-access/maintenance-repository.js';

function sendError(error, response, next) {
  if (error instanceof MaintenanceTrackingError) {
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

// FR-15, BR-07: Maintenance Tracking public interface; routes are registered by the root composition.
export function createMaintenanceTracking({ databasePath, roomManagement, now } = {}) {
  const repository = createMaintenanceRepository({ databasePath });
  let service;
  try {
    service = createMaintenanceService({ repository, roomManagement, now });
  } catch (error) {
    repository.close();
    throw error;
  }

  return {
    close() {
      repository.close();
    },

    listRecords: createHandler((request, response) => {
      response.json(service.listRecords());
    }),

    listRecordsByRoomId: createHandler((request, response) => {
      response.json(service.listRecordsByRoomId(request.params.roomId));
    }),

    getRecord: createHandler((request, response) => {
      const record = service.getRecord(request.params.maintenanceRecordId);
      if (!record) {
        response.status(404).json({ error: 'Maintenance Record not found.' });
        return;
      }
      response.json(record);
    }),

    createRecord: createHandler((request, response) => {
      response.status(201).json(service.createRecord(request.body));
    }),

    updateStatus: createHandler((request, response) => {
      response.json(service.updateStatus(request.params.maintenanceRecordId, request.body));
    }),

    listActivity() {
      return repository.listActivity();
    },
  };
}
