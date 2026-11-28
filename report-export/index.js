// FR-16: Report Export public interface; feature implementation is outside S01.
import {
  createReportExportService,
  ReportExportError,
} from './application-logic/report-export-service.js';

function createHandler(handler) {
  return (request, response, next) => {
    try {
      const report = handler(request);
      response
        .status(200)
        .set('Content-Type', 'text/csv; charset=utf-8')
        .set('Content-Disposition', `attachment; filename="${report.filename}"`)
        .send(report.csv);
    } catch (error) {
      if (error instanceof ReportExportError) {
        response.status(error.status).json({ error: error.message });
        return;
      }
      next(error);
    }
  };
}

// FR-16, BR-08, CON-05–06: Report Export exposes an authenticated, read-only CSV handler.
export function createReportExport({ residentManagement, roomManagement, paymentManagement, now } = {}) {
  const service = createReportExportService({
    residentManagement,
    roomManagement,
    paymentManagement,
    now,
  });

  return {
    getMonthlyReport: createHandler((request) => service.createMonthlyReport(request.params.month)),
  };
}
