import { InstitutionProvider } from './Institution.jsx';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource/roboto/latin-400.css';
import '@fontsource/roboto/latin-500.css';
import '@fontsource/roboto/latin-600.css';
import '@fontsource/roboto/latin-700.css';
import App from './App.jsx';
import './styles.css';
import './community.css';
import './polish.css';
import './styles/foundation.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode><BrowserRouter><InstitutionProvider><App /></InstitutionProvider></BrowserRouter></React.StrictMode>,
);
