import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './index.css';
import { listenForInstall } from './lib/install';
import { hasUnsaved } from './lib/kept';
import { startWorker } from './lib/push';
import { SessionProvider } from './lib/session';
import { UiProvider } from './lib/ui';

// After an update of the site, a page that is still open asks for files that are gone.
// Loading it again gets the new version, unless that would lose what someone typed.
const RELOADED = 'realtime-chat.reloaded';
window.addEventListener('vite:preloadError', () => {
  try {
    const last = Number(sessionStorage.getItem(RELOADED));
    if (hasUnsaved() || Date.now() - last < 60_000) return;
    sessionStorage.setItem(RELOADED, String(Date.now()));
  } catch {
    // Without a note of the last time, this could go on for ever.
    return;
  }
  window.location.reload();
});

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

listenForInstall();
void startWorker();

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
