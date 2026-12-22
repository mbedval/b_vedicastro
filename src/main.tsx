import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { DisplayLangProvider } from './context/DisplayLangContext';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DisplayLangProvider>
      <App />
    </DisplayLangProvider>
  </StrictMode>
);
