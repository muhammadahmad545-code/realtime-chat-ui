import { useSyncExternalStore } from 'react';

const onResize = (change: () => void) => {
  window.addEventListener('resize', change);
  return () => window.removeEventListener('resize', change);
};

/** The same width as `md` in the styles. */
export const isWide = () => matchMedia('(min-width: 48rem)').matches;

/** From this width on, the list of chats stays next to the open one. */
export function useSideBySide() {
  return useSyncExternalStore(onResize, isWide);
}
