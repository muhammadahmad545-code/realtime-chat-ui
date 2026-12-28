import type { Call } from './chat';
import { notificationsOn } from './desktop-notifications';
import type { QuietHours } from './quiet';

/** What the server knows about the notifications of this sign-in. */
export interface PushSettings {
  key: string;
  endpoint: string | null;
  pausedUntil: string | null;
  quietHours: QuietHours | null;
}

export const canPush = () =>
  'serviceWorker' in navigator && 'PushManager' in window;

export async function startWorker() {
  if (!('serviceWorker' in navigator)) return;
  try {
    await navigator.serviceWorker.register('/sw.js');
  } catch {
    // Some browsers forbid it in a private window. Everything else still works.
  }
}

/** Do notifications reach this browser without a page on screen? */
let works = false;
export const pushWorks = () => works;

/** One thing after the other: signing out and in again must not get mixed up. */
let last: Promise<unknown> = Promise.resolve();
const inTurn = <T>(action: () => Promise<T>): Promise<T> => {
  const next = last.then(action);
  last = next.catch(() => {});
  return next;
};

function toBytes(key: string) {
  const text = atob(key.replaceAll('-', '+').replaceAll('_', '/'));
  return Uint8Array.from(text, (letter) => letter.charCodeAt(0));
}
const sameBytes = (a: ArrayBuffer | null, b: Uint8Array) =>
  !!a && new Uint8Array(a).toString() === b.toString();

/**
 * Lets this browser get notifications while the website is closed, if they are turned on
 * here. False when the browser cannot do that.
 */
export const syncPush = (call: Call, { key, endpoint }: PushSettings) =>
  inTurn(async () => {
    works = false;
    if (!canPush() || !notificationsOn()) return false;
    try {
      const { pushManager } = await navigator.serviceWorker.ready;
      const bytes = toBytes(key);
      let mine = await pushManager.getSubscription();
      if (mine && !sameBytes(mine.options.applicationServerKey, bytes)) {
        await mine.unsubscribe();
        mine = null;
      }
      mine ??= await pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: bytes,
      });
      if (mine.endpoint !== endpoint) {
        const { keys } = mine.toJSON();
        await call('/push', {
          method: 'PUT',
          body: {
            endpoint: mine.endpoint,
            p256dh: keys?.p256dh,
            auth: keys?.auth,
          },
        });
      }
      works = true;
    } catch {
      // It is blocked here, or its maker cannot be reached.
    }
    return works;
  });

/** Also works without a connection to the server, so nothing arrives after signing out. */
export const stopPush = () =>
  inTurn(async () => {
    works = false;
    if (!canPush()) return;
    try {
      const worker = await navigator.serviceWorker.getRegistration();
      const mine = await worker?.pushManager.getSubscription();
      await mine?.unsubscribe();
    } catch {
      // There was nothing to stop.
    }
  });

/** Takes away notifications about messages that have been read. */
export async function clearNotifications(room: string) {
  if (!('serviceWorker' in navigator)) return;
  try {
    const worker = await navigator.serviceWorker.getRegistration();
    const shown = await worker?.getNotifications({ tag: tagOf(room) });
    shown?.forEach((notification) => notification.close());
  } catch {
    // Not every browser can list them.
  }
}
/** The same as on the server, so that a newer one replaces the last. */
export const tagOf = (room: string) => `chat:${room}`;
