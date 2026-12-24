import { useEffect, useState } from 'react';

const KEY = 'realtime-chat.theme';
export type Theme = 'system' | 'light' | 'dark';

const system = () => matchMedia('(prefers-color-scheme: dark)');
const saved = (): Theme => {
  const value = localStorage.getItem(KEY);
  return value === 'light' || value === 'dark' ? value : 'system';
};
const apply = (theme: Theme) =>
  document.documentElement.classList.toggle(
    'dark',
    theme === 'system' ? system().matches : theme === 'dark',
  );

/** public/theme.js applies the saved choice before the page is drawn. */
export function useTheme() {
  const [theme, setTheme] = useState(saved);
  useEffect(() => {
    if (theme !== 'system') return;
    const follow = () => apply('system');
    const query = system();
    query.addEventListener('change', follow);
    return () => query.removeEventListener('change', follow);
  }, [theme]);

  return {
    theme,
    setTheme: (next: Theme) => {
      if (next === 'system') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, next);
      apply(next);
      setTheme(next);
    },
  };
}
