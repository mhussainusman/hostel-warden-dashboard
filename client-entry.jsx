import React from 'react';
import { createRoot } from 'react-dom/client';
import AuthenticationApp from './authentication/screens/AuthenticationApp.jsx';
import './authentication/screens/authentication.css';

// NFR-05: Client composition root loads Authentication screens only.
createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthenticationApp />
  </React.StrictMode>,
);
