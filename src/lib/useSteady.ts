import { useEffect, useRef, useState } from 'react';

type Functions = Record<string, (...args: unknown[]) => unknown>;

/**
 * Functions that stay the same ones, and always do what the newest ones do. Whatever gets
 * them is not drawn again just because something else has changed.
 */
export function useSteady<T extends object>(functions: T): T {
  const newest = useRef(functions);
  useEffect(() => {
    newest.current = functions;
  });
  const [steady] = useState(() => {
    const same: Functions = {};
    for (const name of Object.keys(functions)) {
      same[name] = (...args) => (newest.current as Functions)[name]!(...args);
    }
    return same as T;
  });
  return steady;
}
