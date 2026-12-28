import { useSyncExternalStore } from 'react';

const onResize = (change: () => void) => {
  window.addEventListener('resize', change);
  return () => window.removeEventListener('resize', change);
};

/** The same width as `md` in the styles. */
export const isWide = () => matchMedia('(min-width: 48rem)').matches;

/** Like `xl`: the panel of a chat is next to the messages then, else it covers them. */
export const panelIsBeside = () => matchMedia('(min-width: 80rem)').matches;

/** From this width on, the list of chats stays next to the open one. */
export function useSideBySide() {
  return useSyncExternalStore(onResize, isWide);
}
