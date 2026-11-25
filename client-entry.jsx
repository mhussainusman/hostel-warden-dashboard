import React from 'react';
import { createRoot } from 'react-dom/client';
import AuthenticationApp from './authentication/screens/AuthenticationApp.jsx';
import PaymentManagementApp from './payment-management/screens/PaymentManagementApp.jsx';
import ResidentManagementApp from './resident-management/screens/ResidentManagementApp.jsx';
import RoomManagementApp from './room-management/screens/RoomManagementApp.jsx';
import './authentication/screens/authentication.css';
import './payment-management/screens/payment-management.css';
import './resident-management/screens/resident-management.css';
import './room-management/screens/room-management.css';

// NFR-05, FR-09, FR-10, FR-11, FR-12: Client composition root wires screens behind Authentication.
createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthenticationApp>
      <ResidentManagementApp />
      <RoomManagementApp />
      <PaymentManagementApp />
    </AuthenticationApp>
  </React.StrictMode>,
);
