/**
 * The browser's storage. Some people block it, and it can be full. Things are then kept
 * until the page is closed, so everything else still works.
 */
const memory = new Map<string, string>();

export const store = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key) ?? memory.get(key) ?? null;
    } catch {
      return memory.get(key) ?? null;
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
      memory.delete(key);
    } catch {
      // Whatever was stored there before is no longer true.
      this.remove(key);
      memory.set(key, value);
    }
  },
  /** Will it still be there after the page is closed? */
  isKept: (key: string) => !memory.has(key),
  remove(key: string) {
    memory.delete(key);
    try {
      localStorage.removeItem(key);
    } catch {
      // Nothing is stored there then.
    }
  },
};
