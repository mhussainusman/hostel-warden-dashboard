import React from 'react';
import { createRoot } from 'react-dom/client';
import AuthenticationApp from './authentication/screens/AuthenticationApp.jsx';
import ResidentManagementApp from './resident-management/screens/ResidentManagementApp.jsx';
import './authentication/screens/authentication.css';
import './resident-management/screens/resident-management.css';

// NFR-05, FR-10: Client composition root wires screens; Authentication gates Resident Management.
createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthenticationApp>
      <ResidentManagementApp />
    </AuthenticationApp>
  </React.StrictMode>,
);
