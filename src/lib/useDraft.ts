import { useState } from 'react';
import { useChat } from './chat';

/**
 * The fields of a form, starting from what is saved. Changes that are not saved yet are
 * kept while someone looks at another page or closes a panel by accident. Fields they did
 * not touch keep following what is saved, for example from another device.
 */
export function useDraft<T extends Record<string, string>>(
  key: string,
  saved: T,
) {
  const { forms } = useChat();
  const [typed, setTyped] = useState(
    () => (forms.get(key) ?? {}) as Partial<T>,
  );
  const names = Object.keys(typed) as (keyof T)[];
  return {
    values: { ...saved, ...typed },
    changed: names.some((name) => typed[name] !== saved[name]),
    change: (next: Partial<T>) => {
      const all = { ...typed, ...next };
      forms.set(key, all);
      setTyped(all);
    },
    /** After saving, or to go back to what is saved. */
    reset: () => {
      forms.delete(key);
      setTyped({});
    },
  };
}
