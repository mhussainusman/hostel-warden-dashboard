import { createPaymentService, PaymentManagementError } from './application-logic/payment-service.js';
import { createPaymentRepository } from './data-access/payment-repository.js';

function sendError(error, response, next) {
  if (error instanceof PaymentManagementError) {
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

// FR-07–09, FR-12: Payment Management public interface; root composition registers authenticated routes.
export function createPaymentManagement({ databasePath, residentManagement, now } = {}) {
  const repository = createPaymentRepository({ databasePath });
  let service;
  try {
    service = createPaymentService({ repository, residentManagement, now });
  } catch (error) {
    repository.close();
    throw error;
  }

  return {
    close() {
      repository.close();
    },

    getMonth: createHandler((request, response) => {
      response.json(service.getMonth(request.params.month));
    }),

    // FR-12: Payment Management screen open action.
    openMonth: createHandler((request, response) => {
      response.json(service.openMonth(request.params.month));
    }),
    getCurrentPaymentStatuses(residentIds) {
      return service.getCurrentPaymentStatuses(residentIds);
    },
    getDashboardSummary(month) {
      return service.getDashboardSummary(month);
    },

    getResidentTimeline: createHandler((request, response) => {
      response.json(service.getResidentTimeline(request.params.residentId));
    }),

    getResidentTimelineData(residentId, resident) {
      return service.getTimelineForResident(residentId, resident);
    },

    initializeMonth: createHandler((request, response) => {
      response.json(service.initializeMonth(request.params.month, request.body));
    }),

    markPaid: createHandler((request, response) => {
      response.json(service.markPaid(request.params.residentId, request.params.month, request.body));
    }),
  };
}
