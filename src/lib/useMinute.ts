import { useEffect, useState } from 'react';

/** Draws again every minute, so "5 min ago" and "Today" stay true. */
export function useMinute() {
  const [, setMinute] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setMinute((n) => n + 1), 60_000);
    return () => clearInterval(timer);
  }, []);
}
