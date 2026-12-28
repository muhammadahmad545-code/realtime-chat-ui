import { useCallback, useRef, useState } from 'react';

/**
 * A choice that can change here and on other devices. The last two are for functions that
 * go on for long: the choice as it is now, and how often it has changed, so that an older
 * answer of the server does not undo a newer choice.
 */
export function useSetting<T>(first: T) {
  const [value, show] = useState(first);
  const now = useRef(first);
  const changes = useRef(0);
  const set = useCallback((next: T) => {
    now.current = next;
    changes.current += 1;
    show(next);
  }, []);
  return [value, set, now, changes] as const;
}
