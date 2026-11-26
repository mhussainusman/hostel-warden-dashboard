import {
  createDashboardService,
  DashboardAndSearchError,
} from './application-logic/dashboard-service.js';

function sendError(error, response, next) {
  if (error instanceof DashboardAndSearchError) {
    response.status(error.status).json({ error: error.message });
    return;
  }
  next(error);
}

function createHandler(handler) {
  return (request, response, next) => {
    try {
      response.json(handler(request));
    } catch (error) {
      sendError(error, response, next);
    }
  };
}

// FR-01–03: Dashboard and Search public interface exposes a read-only dashboard query.
export function createDashboardAndSearch({ residentManagement, paymentManagement, roomManagement } = {}) {
  const service = createDashboardService({ residentManagement, paymentManagement, roomManagement });
  return {
    getDashboard: createHandler((request) => service.getDashboard(request.params.month)),
  };
}
