import React from 'react';
import ReactDOM from 'react-dom/client';
import '@/ui/styles/tailwind.css';
import { PopupApp } from './App';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <PopupApp />
  </React.StrictMode>,
);
