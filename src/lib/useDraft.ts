import { useState } from 'react';
import { useChat } from './chat';

/**
 * The fields of a form, starting from what is saved. Changes that are not saved yet are
 * kept while someone looks at another page or closes a panel by accident. Fields they did
 * not touch keep following what is saved, for example from another device.
 */
export function useDraft<T extends Record<string, string | boolean>>(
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
    /** After saving. What was typed in the meantime stays. */
    done: (sent: Partial<T>) => {
      const now = (forms.get(key) ?? {}) as Partial<T>;
      const left = Object.fromEntries(
        Object.entries(now).filter(([name, value]) => value !== sent[name]),
      ) as Partial<T>;
      forms.set(key, left);
      setTyped(left);
    },
    /** To go back to what is saved. */
    reset: () => {
      forms.delete(key);
      setTyped({});
    },
  };
}
