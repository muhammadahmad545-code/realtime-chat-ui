import { hasUnsaved } from './kept';

/** How long to wait before each new try, in milliseconds. */
const WAITS = [300, 1500];
const RELOADED = 'realtime-chat.reloaded';

/**
 * After an update of the site, a page that is still open asks for files that are gone.
 * Loading it again gets the new version, unless that would lose what someone typed.
 */
function getNewVersion() {
  // Without a connection there is no newer version either.
  if (!navigator.onLine) return;
  try {
    const last = Number(sessionStorage.getItem(RELOADED));
    if (hasUnsaved() || Date.now() - last < 60_000) return;
    sessionStorage.setItem(RELOADED, String(Date.now()));
  } catch {
    // Without a note of the last time, this could go on for ever.
    return;
  }
  window.location.reload();
}

/** A connection that is away for a moment should not break the page. */
const part =
  <T>(load: () => Promise<T>) =>
  async (): Promise<T> => {
    for (const wait of WAITS) {
      try {
        return await load();
      } catch {
        await new Promise((next) => setTimeout(next, wait));
      }
    }
    try {
      return await load();
    } catch (error) {
      getNewVersion();
      throw error;
    }
  };

const files = {
  bills: () => import('../pages/BillsPage'),
  chat: () => import('../pages/ChatPage'),
  discover: () => import('../pages/DiscoverPage'),
  events: () => import('../pages/EventsPage'),
  activity: () => import('../pages/ActivityPage'),
  invite: () => import('../pages/InvitePage'),
  owner: () => import('../pages/OwnerPage'),
  person: () => import('../pages/PersonPage'),
  settings: () => import('../pages/SettingsPage'),
  starred: () => import('../pages/StarredPage'),
  status: () => import('../pages/StatusPage'),
  emoji: () => import('../components/EmojiPanel'),
  stickers: () => import('../components/StickerPanel'),
};

/** Parts of the site that are only loaded when somebody needs them. */
export const PARTS = {
  bills: part(files.bills),
  chat: part(files.chat),
  discover: part(files.discover),
  events: part(files.events),
  activity: part(files.activity),
  invite: part(files.invite),
  owner: part(files.owner),
  person: part(files.person),
  settings: part(files.settings),
  starred: part(files.starred),
  status: part(files.status),
  emoji: part(files.emoji),
  stickers: part(files.stickers),
};

/** A moment after the start, so that they are also there without a connection. */
export function loadAllParts() {
  // A part that fails now is tried again when it is needed.
  Object.values(files).forEach((load) => void load().catch(() => {}));
}
