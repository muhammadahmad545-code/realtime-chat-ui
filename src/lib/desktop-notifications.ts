import { choiceOf } from './choices';
import { store } from './store';

const KEY = 'realtime-chat.notifications';

export const canNotify = () => 'Notification' in window;

export const notificationsOn = () =>
  canNotify() &&
  Notification.permission === 'granted' &&
  store.get(KEY) === 'on';

/** Asks the browser for permission. Returns why it did not work, or an empty text. */
export async function turnOnNotifications(): Promise<string> {
  if ((await Notification.requestPermission()) !== 'granted') {
    return 'Your browser blocks notifications for this site. Allow them in the browser’s site settings, then try again.';
  }
  store.set(KEY, 'on');
  return '';
}
export const turnOffNotifications = () => store.remove(KEY);

/** Instead of what a message says. The same is in public/sw.js. */
const HIDDEN = 'Open Realtime Chat to read it';

/**
 * Tells the service worker, which shows notifications while the website is closed. It
 * cannot read the choices of the page, only what is in a cache.
 */
export async function shareHiding() {
  try {
    const notes = await caches.open('choices');
    if (choiceOf('hideText')) await notes.put('/hide-text', new Response());
    else await notes.delete('/hide-text');
  } catch {
    // Without a cache there is no notification from there either.
  }
}

export function showNotification(
  title: string,
  body: string,
  tag: string,
  /** The page it opens. */
  url: string,
  open: (url: string) => void,
  /** Nothing that someone wrote, so there is nothing to hide. */
  plain = false,
) {
  if (!notificationsOn()) return;
  // The same tag replaces the last one, also from another tab.
  const details = {
    body: choiceOf('hideText') && !plain ? HIDDEN : body.slice(0, 140),
    tag,
    icon: '/icon-192.png',
  };
  try {
    const notification = new Notification(title, details);
    notification.onclick = () => {
      window.focus();
      open(url);
      notification.close();
    };
  } catch {
    // Android only allows them from the service worker, which also opens the page.
    navigator.serviceWorker
      ?.getRegistration()
      .then((worker) =>
        worker?.showNotification(title, { ...details, data: { url } }),
      )
      .catch(() => {});
  }
}
