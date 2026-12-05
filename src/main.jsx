/** 정의: React StrictMode와 BrowserRouter를 연결해 FACt.Smack SPA를 DOM에 마운트하는 진입점이다. */
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import GuestFeedback from './features/feedback/GuestFeedback.jsx';
import './styles/global.css';
import { initializePwa, setPwaLocale } from './services/pwaInstall.js';

import { resolveLocale, localeTag } from './services/locale.js';

const initialLanguage = resolveLocale(location.search, window, { restoreAuth: false });
document.documentElement.lang = localeTag(initialLanguage);
setPwaLocale(initialLanguage);
initializePwa();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      {window.location.pathname === '/feedback' ? <GuestFeedback /> : <App />}
    </BrowserRouter>
  </React.StrictMode>,
);
