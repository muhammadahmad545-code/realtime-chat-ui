import { useRef, useState } from 'react';

/**
 * A choice that shows at once, before the server has it, so that quick clicks add up.
 * Sent one after the other, or an earlier choice could arrive last.
 */
export function useLastChoice<T>(
  now: T,
  send: (choice: T) => Promise<unknown>,
): [T, (choice: T) => void] {
  const [chosen, setChosen] = useState<{ choice: T } | null>(null);
  const clicks = useRef(0);
  const sending = useRef<Promise<unknown>>(Promise.resolve());
  const choose = (choice: T) => {
    const click = ++clicks.current;
    setChosen({ choice });
    sending.current = sending.current
      .then(() => (click === clicks.current ? send(choice) : undefined))
      .then(() => {
        if (click === clicks.current) setChosen(null);
      });
  };
  return [chosen ? chosen.choice : now, choose];
}
