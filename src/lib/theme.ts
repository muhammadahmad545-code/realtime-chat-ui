import { useState } from 'react';

const KEY = 'realtime-chat.theme';
export type Theme = 'system' | 'light' | 'dark';

const saved = (): Theme => {
  const value = localStorage.getItem(KEY);
  return value === 'light' || value === 'dark' ? value : 'system';
};

/** The choice in the settings. public/theme.js applies it, also when the device changes. */
export function useTheme() {
  const [theme, setTheme] = useState(saved);
  return {
    theme,
    setTheme: (next: Theme) => {
      if (next === 'system') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, next);
      const dark =
        next === 'system'
          ? matchMedia('(prefers-color-scheme: dark)').matches
          : next === 'dark';
      document.documentElement.classList.toggle('dark', dark);
      setTheme(next);
    },
  };
}
