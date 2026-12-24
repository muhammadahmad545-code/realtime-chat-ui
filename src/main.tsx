import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './index.css';
import { SessionProvider } from './lib/session';
import { UiProvider } from './lib/ui';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <SessionProvider>
        <UiProvider>
          <App />
        </UiProvider>
      </SessionProvider>
    </BrowserRouter>
  </StrictMode>,
);
