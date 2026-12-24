import { useState } from 'react';

const KEY = 'realtime-chat.theme';

/** Light or dark. index.html applies the saved choice before the page is drawn. */
export function useTheme() {
  const [dark, setDark] = useState(() =>
    document.documentElement.classList.contains('dark'),
  );
  const toggle = () => {
    document.documentElement.classList.toggle('dark', !dark);
    localStorage.setItem(KEY, dark ? 'light' : 'dark');
    setDark(!dark);
  };
  return { dark, toggle };
}
