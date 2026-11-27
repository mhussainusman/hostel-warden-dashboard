import {
  createDashboardService,
  DashboardAndSearchError,
} from './application-logic/dashboard-service.js';
import {
  createDashboardSearchService,
  DashboardSearchError,
} from './application-logic/search-service.js';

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
      if (error instanceof DashboardSearchError) {
        response.status(error.status).json({ error: error.message });
        return;
      }
      sendError(error, response, next);
    }
  };
}

// FR-01–03, FR-06–07: Dashboard and Search exposes read-only dashboard and Resident timeline queries.
export function createDashboardAndSearch({
  residentManagement,
  paymentManagement,
  roomManagement,
} = {}) {
  const service = createDashboardService({ residentManagement, paymentManagement, roomManagement });
  const searchService = createDashboardSearchService({ residentManagement, paymentManagement });
  return {
    getDashboard: createHandler((request) => service.getDashboard(request.params.month)),
    getResidentTimeline: createHandler((request) => (
      searchService.searchResidentTimeline(request.params.residentId)
    )),
  };
}
