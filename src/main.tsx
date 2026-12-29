import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import StartingNote from './components/StartingNote';
import Tooltips from './components/Tooltips';
import './index.css';
import { wakeServer } from './lib/api';
import { listenForInstall } from './lib/install';
import { startWorker } from './lib/push';
import { SessionProvider } from './lib/session';
import { UiProvider } from './lib/ui';

// A file dropped next to the right place would replace the chat with that file.
for (const type of ['dragover', 'drop'] as const) {
  window.addEventListener(type, (event) => {
    const onField =
      event.target instanceof HTMLInputElement && event.target.type === 'file';
    if (!onField && event.dataTransfer?.types.includes('Files')) {
      event.preventDefault();
    }
  });
}

void wakeServer();
listenForInstall();
void startWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <SessionProvider>
        <UiProvider>
          <App />
          <Tooltips />
          <StartingNote />
        </UiProvider>
      </SessionProvider>
    </BrowserRouter>
  </StrictMode>,
);
