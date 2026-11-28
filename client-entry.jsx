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

const pages = [
  {
    href: '/dashboard',
    label: 'Dashboard',
    description: 'Monthly collection, occupancy, and a quick hostel overview.',
    content: <DashboardAndSearchApp view="dashboard" />,
  },
  {
    href: '/residents',
    label: 'Residents',
    description: 'Find, add, update, assign, transfer, and depart Residents.',
    content: <ResidentManagementApp />,
  },
  {
    href: '/rooms',
    label: 'Rooms',
    description: 'Room Map, occupancy details, and Room setup.',
    content: <RoomManagementApp />,
  },
  {
    href: '/payments',
    label: 'Payments',
    description: 'Monthly records, payment actions, and Resident timelines.',
    content: (
      <>
        <DashboardAndSearchApp view="timeline" />
        <PaymentManagementApp />
      </>
    ),
  },
  {
    href: '/visitors',
    label: 'Visitors',
    description: 'Visitor check-in, check-out, current visits, and history.',
    content: <VisitorLogApp />,
  },
  {
    href: '/maintenance',
    label: 'Maintenance',
    description: 'Room maintenance records, updates, and history.',
    content: <MaintenanceTrackingApp />,
  },
  {
    href: '/reports',
    label: 'Reports',
    description: 'Choose a month and download its rent collection report.',
    content: <ReportExportApp />,
  },
];

// NFR-05, FR-01–16: Client composition root wires authenticated page screens.
createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthenticationApp pages={pages} />
  </React.StrictMode>,
);
