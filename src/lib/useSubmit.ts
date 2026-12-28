import { useCallback, useState } from 'react';

/** For a form: whether it is being sent, and what was wrong with it. */
export function useSubmit() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const send = useCallback(async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (problem) {
      setError((problem as Error).message);
    }
    setBusy(false);
  }, []);
  return { error, setError, busy, send };
}
