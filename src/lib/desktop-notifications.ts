const KEY = 'realtime-chat.notifications';

export const canNotify = () => 'Notification' in window;

export const notificationsOn = () =>
  canNotify() &&
  Notification.permission === 'granted' &&
  localStorage.getItem(KEY) === 'on';

/** Asks the browser for permission. Returns why it did not work, or an empty text. */
export async function turnOnNotifications(): Promise<string> {
  if ((await Notification.requestPermission()) !== 'granted') {
    return 'Your browser blocks notifications for this site. Allow them in the browser’s site settings, then try again.';
  }
  localStorage.setItem(KEY, 'on');
  return '';
}
export const turnOffNotifications = () => localStorage.removeItem(KEY);

export function showNotification(
  title: string,
  body: string,
  tag: string,
  onClick: () => void,
) {
  if (!notificationsOn()) return;
  try {
    // The same tag replaces the last one, also from another tab.
    const notification = new Notification(title, {
      body: body.slice(0, 140),
      tag,
      icon: '/icon.svg',
    });
    notification.onclick = () => {
      window.focus();
      onClick();
      notification.close();
    };
  } catch {
    // Chrome on Android only allows these from a service worker.
  }
}
