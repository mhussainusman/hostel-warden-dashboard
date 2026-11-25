import React from 'react';
import { createRoot } from 'react-dom/client';
import AuthenticationApp from './authentication/screens/AuthenticationApp.jsx';
import ResidentManagementApp from './resident-management/screens/ResidentManagementApp.jsx';
import RoomManagementApp from './room-management/screens/RoomManagementApp.jsx';
import './authentication/screens/authentication.css';
import './resident-management/screens/resident-management.css';
import './room-management/screens/room-management.css';

// NFR-05, FR-10, FR-11: Client composition root wires screens behind Authentication.
createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthenticationApp>
      <ResidentManagementApp />
      <RoomManagementApp />
    </AuthenticationApp>
  </React.StrictMode>,
);
