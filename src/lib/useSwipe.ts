import { useRef, type TouchEvent } from 'react';

const FAR_PX = 56;
/** Here a phone has its own gesture for going back. */
const EDGE_PX = 28;

/** Pulling something to the right with a finger. */
export function useSwipe(act: () => void, on: boolean) {
  const from = useRef<{ x: number; y: number } | null>(null);
  const pulled = useRef(0);

  const move = (row: HTMLElement, x: number) => {
    pulled.current = x;
    row.style.setProperty('--pulled', `${x}px`);
    row.toggleAttribute('data-far', x >= FAR_PX);
  };
  const stop = (event: TouchEvent<HTMLElement>) => {
    const far = pulled.current >= FAR_PX;
    from.current = null;
    if (pulled.current) move(event.currentTarget, 0);
    return far;
  };

  /** Once a menu has opened, pulling does nothing more. */
  const cancel = (row: HTMLElement | null) => {
    from.current = null;
    if (row && pulled.current) move(row, 0);
  };

  const events = {
    onTouchStart: (event: TouchEvent<HTMLElement>) => {
      const finger = event.touches[0];
      const { target } = event;
      from.current =
        on &&
        finger &&
        event.touches.length === 1 &&
        finger.clientX > EDGE_PX &&
        // The slider of a recording is pulled as well.
        !(target instanceof HTMLInputElement)
          ? { x: finger.clientX, y: finger.clientY }
          : null;
    },
    onTouchMove: (event: TouchEvent<HTMLElement>) => {
      const finger = event.touches[0];
      if (!from.current || !finger) return;
      const x = finger.clientX - from.current.x;
      const y = Math.abs(finger.clientY - from.current.y);
      // Scrolling, not pulling.
      if (!pulled.current && y > Math.abs(x)) {
        from.current = null;
        return;
      }
      if (x > 8 || pulled.current) {
        move(event.currentTarget, Math.min(Math.max(x, 0), FAR_PX + 16));
      }
    },
    onTouchEnd: (event: TouchEvent<HTMLElement>) => {
      if (stop(event)) act();
    },
    onTouchCancel: (event: TouchEvent<HTMLElement>) => void stop(event),
  };
  return { events, cancel };
}
