import { useCallback, useEffect, useState } from 'react';
import { useChat } from './chat';

/** Loads something from the server, again when the address changes or on `reload`. */
export function useLoad<T>(path: string | null) {
  const { call } = useChat();
  const [state, setState] = useState<{
    path: string | null;
    data: T | null;
    error: string;
  }>({ path: null, data: null, error: '' });
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (path === null) return;
    const abort = new AbortController();
    call<T>(path, { signal: abort.signal })
      .then((data) => setState({ path, data, error: '' }))
      .catch((error: Error) => {
        if (!abort.signal.aborted) {
          setState({ path, data: null, error: error.message });
        }
      });
    return () => abort.abort();
  }, [path, round, call]);

  const reload = useCallback(() => setRound((n) => n + 1), []);
  // While another address loads, the old answer stays on screen.
  return {
    data: state.data,
    error: state.error,
    current: state.path === path,
    reload,
  };
}
