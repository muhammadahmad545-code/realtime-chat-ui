import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from './api';
import { useChat } from './chat';

interface Options<T> {
  /** Live events that mean the answer has changed. */
  events?: readonly string[];
  /** Leaves out events that are about something else. */
  when?: (event: unknown) => boolean;
  /** Puts a newer answer into the one on screen. */
  merge?: (old: T, next: T) => T;
}

/**
 * Loads something from the server and keeps it up to date: again when the address
 * changes, on its live events, after a lost connection, and when you come back to the tab.
 */
export function useLoad<T>(path: string | null, options: Options<T> = {}) {
  const { call, socket, connection } = useChat();
  const [state, setState] = useState<{
    path: string | null;
    data: T | null;
    error: string;
    /** Of the refusal: 404 when it is not there. 0 without an answer. */
    status: number;
  }>({ path: null, data: null, error: '', status: 0 });
  const [round, setRound] = useState(0);
  const events = options.events?.join(' ') ?? '';
  const merge = useRef(options.merge);
  const when = useRef(options.when);
  useEffect(() => {
    merge.current = options.merge;
    when.current = options.when;
  });

  useEffect(() => {
    if (path === null) return;
    const abort = new AbortController();
    call<T>(path, { signal: abort.signal })
      .then((next) =>
        setState(({ path: before, data }) => ({
          path,
          data:
            merge.current && data !== null && before === path
              ? merge.current(data, next)
              : next,
          error: '',
          status: 0,
        })),
      )
      .catch((error: Error) => {
        if (abort.signal.aborted) return;
        const status = error instanceof ApiError ? error.status : 0;
        const refused = status >= 400 && status < 500 && status !== 429;
        setState((old) =>
          // Without a connection, what is on screen is better than nothing.
          !refused && old.path === path && old.data !== null
            ? old
            : { path, data: null, error: error.message, status },
        );
      });
    return () => abort.abort();
  }, [path, round, connection, call]);

  const reload = useCallback(() => setRound((n) => n + 1), []);
  /** Puts in what the server answered to a change. */
  const setData = useCallback(
    (data: T) => setState((old) => ({ ...old, data })),
    [],
  );
  useEffect(() => {
    const names = events ? events.split(' ') : [];
    const heard = (event: unknown) => {
      if (when.current?.(event) ?? true) reload();
    };
    names.forEach((name) => socket.on(name, heard));
    window.addEventListener('focus', reload);
    return () => {
      names.forEach((name) => socket.off(name, heard));
      window.removeEventListener('focus', reload);
    };
  }, [socket, events, reload]);

  // While another address loads, the old answer stays on screen.
  return {
    data: state.data,
    error: state.error,
    status: state.status,
    current: state.path === path,
    reload,
    setData,
  };
}
