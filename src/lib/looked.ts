const KEY = 'realtime-chat.looked';

/** One-time pictures that were on this screen, also before the page was loaded again. */
export function lookedAt(): ReadonlySet<string> {
  try {
    return new Set((sessionStorage.getItem(KEY) ?? '').split(' '));
  } catch {
    return new Set();
  }
}

export function rememberLooked(ids: ReadonlySet<string>) {
  try {
    sessionStorage.setItem(KEY, [...ids].join(' '));
  } catch {
    // Then it is known until the page is loaded again.
  }
}
