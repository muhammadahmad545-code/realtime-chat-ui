import { useEffect } from 'react';

/** The browser asks before the page is closed, because something would be lost. */
export function useWarnBeforeLeaving(on: boolean) {
  useEffect(() => {
    if (!on) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [on]);
}
