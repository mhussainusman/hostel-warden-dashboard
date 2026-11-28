import React from 'react';
import { createRoot } from 'react-dom/client';
import AuthenticationApp from './authentication/screens/AuthenticationApp.jsx';
import DashboardAndSearchApp from './dashboard-and-search/screens/DashboardAndSearchApp.jsx';
import PaymentManagementApp from './payment-management/screens/PaymentManagementApp.jsx';
import ReportExportApp from './report-export/screens/ReportExportApp.jsx';
import ResidentManagementApp from './resident-management/screens/ResidentManagementApp.jsx';
import RoomManagementApp from './room-management/screens/RoomManagementApp.jsx';
import MaintenanceTrackingApp from './maintenance-tracking/screens/MaintenanceTrackingApp.jsx';
import VisitorLogApp from './visitor-log/screens/VisitorLogApp.jsx';
import './authentication/screens/authentication.css';
import './dashboard-and-search/screens/dashboard-and-search.css';
import './payment-management/screens/payment-management.css';
import './report-export/screens/report-export.css';
import './resident-management/screens/resident-management.css';
import './room-management/screens/room-management.css';
import './maintenance-tracking/screens/maintenance-tracking.css';
import './visitor-log/screens/visitor-log.css';

// NFR-05, FR-06–16: Client composition root wires screens behind Authentication.
createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthenticationApp>
      <DashboardAndSearchApp />
      <ResidentManagementApp />
      <RoomManagementApp />
      <PaymentManagementApp />
      <ReportExportApp />
      <VisitorLogApp />
      <MaintenanceTrackingApp />
    </AuthenticationApp>
  </React.StrictMode>,
);
