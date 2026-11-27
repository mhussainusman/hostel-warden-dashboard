import { createVisitorService, VisitorLogError } from './application-logic/visitor-service.js';
import { createVisitorRepository } from './data-access/visitor-repository.js';

function sendError(error, response, next) {
  if (error instanceof VisitorLogError) {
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

// FR-14, AC-14.1–14.3, AC-14.7–14.8: Visitor Log public interface; routes are registered by the root composition.
export function createVisitorLog({ databasePath, residentManagement, now } = {}) {
  const repository = createVisitorRepository({ databasePath });
  let service;
  try {
    service = createVisitorService({ repository, residentManagement, now });
  } catch (error) {
    repository.close();
    throw error;
  }

  return {
    close() {
      repository.close();
    },

    listActiveVisitors: createHandler((request, response) => {
      response.json(service.listActiveVisitors());
    }),

    // FR-14, AC-14.4–14.6: Authenticated read-only Visitor Log history search.
    searchVisitorHistory: createHandler((request, response) => {
      const filters = {};
      if (typeof request.query.date === 'string') {
        filters.date = request.query.date;
      }
      if (typeof request.query.residentId === 'string') {
        filters.residentId = request.query.residentId;
      }
      response.json(service.searchVisitorHistory(filters));
    }),

    checkIn: createHandler((request, response) => {
      response.status(201).json(service.checkIn(request.body));
    }),

    checkOut: createHandler((request, response) => {
      response.json(service.checkOut(request.params.visitorRecordId, request.body ?? {}));
    }),
  };
}
