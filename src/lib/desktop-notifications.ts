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

export function showNotification(
  title: string,
  body: string,
  tag: string,
  /** The page it opens. */
  url: string,
  open: (url: string) => void,
) {
  if (!notificationsOn()) return;
  // The same tag replaces the last one, also from another tab.
  const details = { body: body.slice(0, 140), tag, icon: '/icon-192.png' };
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
