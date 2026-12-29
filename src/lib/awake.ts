import { useSyncExternalStore } from 'react';

/** A free host puts the server to sleep when nobody is there. Waking it takes a minute. */
const WAIT_MS = 120_000;
const AGAIN_MS = 2000;
/** Shorter waits are nothing to talk about. */
export const LONG_MS = 4000;

let answered = false;
let gaveUp = false;
let waking: Promise<boolean> | undefined;
let starting = false;
const listeners = new Set<() => void>();
const say = (now: boolean) => {
  if (starting === now) return;
  starting = now;
  listeners.forEach((listener) => listener());
};

const pause = (ms: number) => new Promise((next) => setTimeout(next, ms));

async function isUp(health: string, until: number) {
  try {
    const signal = AbortSignal.timeout(Math.max(until - Date.now(), 1));
    return (await fetch(health, { signal, cache: 'no-store' })).ok;
  } catch {
    // Asleep: the host answers in its place, or nobody does.
    return false;
  }
}

/** Asks the server until it answers, and says so when that takes long. */
export function wake(health: string): Promise<boolean> {
  waking ??= (async () => {
    const until = Date.now() + WAIT_MS;
    const slow = setTimeout(() => say(navigator.onLine), LONG_MS);
    let up = false;
    while (!(up = await isUp(health, until))) {
      if (!navigator.onLine || Date.now() + AGAIN_MS > until) break;
      await pause(AGAIN_MS);
    }
    clearTimeout(slow);
    say(false);
    answered ||= up;
    gaveUp = !up && navigator.onLine;
    waking = undefined;
    return up;
  })();
  return waking;
}

/** Not when it answered since this page was opened, or when waiting did not help. */
export const mayBeAsleep = () => !answered && !gaveUp;

const listen = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useIsStarting = () => useSyncExternalStore(listen, () => starting);
