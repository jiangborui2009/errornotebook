import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
import './styles-1.14.css';
import './styles-teach.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

const nativeShell = Boolean(window.ShiyiBridge || /ShiyiAndroid|ShiyiDesktop/i.test(navigator.userAgent));

if (import.meta.env.PROD && 'serviceWorker' in navigator && !nativeShell) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Offline support is optional; the app still works online.
    });
  });
}
