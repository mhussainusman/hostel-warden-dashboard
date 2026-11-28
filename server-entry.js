import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createAuthentication } from './authentication/index.js';
import { createPaymentManagement } from './payment-management/index.js';
import { createReportExport } from './report-export/index.js';
import { createResidentManagement } from './resident-management/index.js';
import { createRoomManagement } from './room-management/index.js';
import { createMaintenanceTracking } from './maintenance-tracking/index.js';
import { createDashboardAndSearch } from './dashboard-and-search/index.js';
import { createVisitorLog } from './visitor-log/index.js';

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

// NFR-05: Root composition wires Authentication routes and protects all other API routes.
export function createApplication(authentication, {
  residentManagement,
  roomManagement,
  maintenanceTracking,
  paymentManagement,
  reportExport,
  visitorLog,
  dashboardAndSearch,
  vite,
  distDirectory = path.join(projectRoot, 'dist'),
  serveFrontend = true,
} = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));
  app.use(authentication.sessionMiddleware);

  // NFR-05: Sign-in status is part of the public sign-in flow; it returns no protected data.
  app.get('/api/auth/sign-in', authentication.getSignInStatus);
  // NFR-05: Credential verification is one of the only pre-authentication routes.
  app.post('/api/auth/sign-in', authentication.signIn);
  // NFR-05: Reset request is one of the only pre-authentication routes.
  app.post('/api/auth/reset-request', authentication.requestPasswordReset);
  // NFR-05: Reset-link handling is one of the only pre-authentication routes.
  app.post('/api/auth/reset-password', authentication.resetPassword);

  app.use('/api', authentication.requireAuthenticated);
  // NFR-05: Sign-out is available only to an authenticated Warden.
  app.post('/api/auth/sign-out', authentication.signOut);

  if (residentManagement) {
    // FR-10, AC-10.1: Find a Resident by their unique Resident ID.
    app.get('/api/residents/:residentId', residentManagement.findResident);
    // FR-10, AC-10.1–10.2: Create a Resident with Active status.
    app.post('/api/residents', residentManagement.createResident);
    // FR-10, AC-10.1: Update Resident-owned profile fields.
    app.patch('/api/residents/:residentId', residentManagement.updateResident);
    // FR-10, AC-10.2: Mark a Resident Departed without deleting the record.
    app.post('/api/residents/:residentId/depart', residentManagement.markDeparted);
    // FR-10, AC-10.2: Assign or transfer only after Room Management confirms Room ID and capacity.
    app.post('/api/residents/:residentId/transfer', residentManagement.transferResident);
  }

  if (roomManagement) {
    // FR-04, AC-04.1–04.4: List Rooms with calculated Room Status for the floor-grouped map.
    app.get('/api/rooms', roomManagement.listRooms);
    // FR-05, AC-05.1–05.4: Read one Room and its Resident details through Resident Management.
    app.get('/api/rooms/:roomId', roomManagement.getRoomDetails);
    // FR-11, AC-11.1: Create Room master data owned by Room Management.
    app.post('/api/rooms', roomManagement.createRoom);
    // FR-11, AC-11.1: Update Room-owned floor grouping data.
    app.patch('/api/rooms/:roomId', roomManagement.updateRoom);
  }

  if (maintenanceTracking) {
    // FR-15, AC-15.1–15.4: Create and list Room Maintenance Records.
    app.get('/api/maintenance-records', maintenanceTracking.listRecords);
    app.post('/api/maintenance-records', maintenanceTracking.createRecord);
    // FR-15, AC-15.5–15.6, BR-07: Read a Room's history through Maintenance Tracking.
    app.get('/api/maintenance-records/room/:roomId', maintenanceTracking.listRecordsByRoomId);
    // FR-15, AC-15.3, AC-15.7: Update status and reopen Resolved Records.
    app.get('/api/maintenance-records/:maintenanceRecordId', maintenanceTracking.getRecord);
    app.patch('/api/maintenance-records/:maintenanceRecordId/status', maintenanceTracking.updateStatus);
  }

  if (paymentManagement) {
    // FR-07, FR-08: Read one Resident's timeline from Payment Management's owning interface.
    app.get('/api/payments/:residentId/timeline', paymentManagement.getResidentTimeline);
    // FR-09, FR-12: Read the selected month's Payment Records through Payment Management.
    app.get('/api/payments/:month', paymentManagement.getMonth);
    // FR-12: Create the month's missing Unpaid records when the Warden opens the Payment screen.
    app.post('/api/payments/:month/open', paymentManagement.openMonth);
    // FR-12: Initialize records that need a first rent amount after explicit Warden action.
    app.post('/api/payments/:month/initialize', paymentManagement.initializeMonth);
    // FR-09, FR-12: Mark full rent Paid only after the Warden confirms.
    app.post('/api/payments/:month/:residentId/mark-paid', paymentManagement.markPaid);
  }

  if (reportExport) {
    // FR-16, AC-16.1–16.8, BR-08–09, CON-05–06: Authentication protects this read-only CSV download.
    app.get('/api/reports/rent-collection/:month', reportExport.getMonthlyReport);
  }

  if (visitorLog) {
    // FR-14, AC-14.1–14.3: List active Visitor Records after Authentication.
    app.get('/api/visitors/active', visitorLog.listActiveVisitors);
    // FR-14, AC-14.4–14.6: Search Visitor Log history by approved date or Resident ID criteria.
    app.get('/api/visitors/history', visitorLog.searchVisitorHistory);
    // FR-14, AC-14.1, AC-14.7–14.8: Check in a visitor through Visitor Log.
    app.post('/api/visitors', visitorLog.checkIn);
    // FR-14, AC-14.2, AC-14.8: Check out a visitor through Visitor Log.
    app.post('/api/visitors/:visitorRecordId/checkout', visitorLog.checkOut);
  }

  if (dashboardAndSearch) {
    // FR-01–03: Authentication protects this read-only selected-month dashboard route.
    app.get('/api/dashboard/:month', dashboardAndSearch.getDashboard);
    // FR-06–07, NFR-05: Authentication protects Resident ID search and its read-only timeline.
    app.get('/api/search/residents/:residentId/timeline', dashboardAndSearch.getResidentTimeline);
  }

  // NFR-05: Unknown API routes remain behind Authentication.
  app.use('/api', (request, response) => {
    response.status(404).json({ error: 'API route not found.' });
  });

  if (vite) {
    app.use(vite.middlewares);
    // NFR-05: Serve the public sign-in/reset application shell through Vite in development.
    app.get('/', async (request, response, next) => {
      try {
        const indexHtml = await readFile(path.join(projectRoot, 'index.html'), 'utf8');
        const transformedHtml = await vite.transformIndexHtml(request.originalUrl, indexHtml);
        response.status(200).type('html').send(transformedHtml);
      } catch (error) {
        vite.ssrFixStacktrace(error);
        next(error);
      }
    });
  } else if (serveFrontend) {
    app.use(express.static(distDirectory, { index: false }));
    // NFR-05: Serve only the public sign-in/reset application shell before authentication.
    app.get(/.*/, (request, response, next) => {
      response.sendFile(path.join(distDirectory, 'index.html'), (error) => {
        if (error) {
          next(error);
        }
      });
    });
  }

  app.use((error, request, response, next) => {
    console.error(`[server] ${error.message}`);
    if (response.headersSent) {
      next(error);
      return;
    }
    response.status(500).json({ error: 'The request could not be completed. Check the server output for details.' });
  });
  return app;
}

async function startServer() {
  const host = process.env.HOST || '127.0.0.1';
  if (host !== '127.0.0.1') {
    throw new Error('HOST must be 127.0.0.1. The demo must not be exposed on the LAN.');
  }
  const port = Number(process.env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be a valid TCP port from 1 through 65535.');
  }

  const authentication = createAuthentication({
    sessionSecret: process.env.SESSION_SECRET,
    initialWarden: {
      email: process.env.WARDEN_EMAIL,
      password: process.env.WARDEN_INITIAL_PASSWORD,
    },
    smtp: {
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 0),
      user: process.env.SMTP_USER,
      password: process.env.SMTP_APP_PASSWORD,
      from: process.env.SMTP_FROM,
    },
    applicationUrl: `http://127.0.0.1:${port}`,
  });

  const developmentMode = process.argv.includes('--dev');
  let vite;
  let residentManagement;
  let roomManagement;
  let maintenanceTracking;
  let paymentManagement;
  let reportExport;
  let dashboardAndSearch;
  let visitorLog;
  try {
    const roomManagementInterface = {
      getRoomCapacity(roomId) {
        return roomManagement.getRoomCapacity(roomId);
      },
    };
    residentManagement = createResidentManagement({ roomManagement: roomManagementInterface });
    roomManagement = createRoomManagement({
      residentManagement,
      paymentManagement: {
        getCurrentPaymentStatuses(residentIds) {
          return paymentManagement.getCurrentPaymentStatuses(residentIds);
        },
      },
    });
    maintenanceTracking = createMaintenanceTracking({
      roomManagement: {
        getRoomCapacity(roomId) {
          return roomManagement.getRoomCapacity(roomId);
        },
      },
    });
    paymentManagement = createPaymentManagement({ residentManagement });
    reportExport = createReportExport({
      residentManagement,
      roomManagement,
      paymentManagement,
    });
    dashboardAndSearch = createDashboardAndSearch({
      residentManagement,
      roomManagement,
      paymentManagement,
    });
    visitorLog = createVisitorLog({ residentManagement });
    if (developmentMode) {
      vite = await createViteServer({
        configFile: path.join(projectRoot, 'vite.config.js'),
        server: {
          middlewareMode: true,
          host: '127.0.0.1',
        },
        appType: 'spa',
      });
    }

    const app = createApplication(authentication, {
      residentManagement,
      roomManagement,
      maintenanceTracking,
      paymentManagement,
      reportExport,
      visitorLog,
      dashboardAndSearch,
      vite,
      serveFrontend: !developmentMode,
    });
    const server = app.listen(port, '127.0.0.1', () => {
      console.log(`Hostel Warden Dashboard listening at http://127.0.0.1:${port}`);
    });

    const shutdown = () => {
      server.close(() => {
        vite?.close();
        maintenanceTracking?.close();
        roomManagement.close();
        paymentManagement.close();
        visitorLog.close();
        residentManagement.close();
        authentication.close();
      });
    };
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
  } catch (error) {
    await vite?.close();
    maintenanceTracking?.close();
    roomManagement?.close();
    paymentManagement?.close();
    visitorLog?.close();
    residentManagement?.close();
    authentication.close();
    throw error;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startServer().catch((error) => {
    console.error(`[startup] ${error.message}`);
    process.exitCode = 1;
  });
}
