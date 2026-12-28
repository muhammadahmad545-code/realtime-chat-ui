import {
  useEffect,
  useRef,
  type MouseEvent,
  type SyntheticEvent,
  type TouchEvent,
} from 'react';

const HOLD_MS = 500;
/** A finger is never completely still. */
const SLACK_PX = 10;

/** Opens a menu by holding a finger on something, or with the right mouse button. */
export function useLongPress<T>(
  open: (what: T, at: DOMRect) => void,
  /** Without it the right button keeps the menu of the browser. */
  mouse = true,
) {
  const held = useRef({ timer: 0, x: 0, y: 0, opened: false });
  const stop = () => {
    clearTimeout(held.current.timer);
    held.current.timer = 0;
  };
  useEffect(() => stop, []);

  return (what: T) => ({
    onTouchStart: ({ touches }: TouchEvent) => {
      stop();
      const finger = touches[0];
      if (!finger || touches.length > 1) return;
      const { clientX: x, clientY: y } = finger;
      // Safari on a phone tells nobody, so this counts the time itself.
      const timer = window.setTimeout(() => {
        held.current = { ...held.current, timer: 0, opened: true };
        open(what, new DOMRect(x, y));
      }, HOLD_MS);
      held.current = { timer, x, y, opened: false };
    },
    onTouchMove: ({ touches }: TouchEvent) => {
      const { x, y } = held.current;
      const finger = touches[0];
      if (
        !finger ||
        Math.hypot(finger.clientX - x, finger.clientY - y) > SLACK_PX
      ) {
        stop();
      }
    },
    onTouchEnd: stop,
    onTouchCancel: stop,
    onContextMenu: (event: MouseEvent) => {
      const { timer, opened } = held.current;
      if (!mouse && !timer && !opened) return;
      event.preventDefault();
      if (opened) return;
      if (timer) held.current.opened = true;
      stop();
      open(what, new DOMRect(event.clientX, event.clientY));
    },
    /** Letting go is not a click on what is below. */
    onClickCapture: (event: SyntheticEvent) => {
      if (!held.current.opened) return;
      held.current.opened = false;
      event.preventDefault();
      event.stopPropagation();
    },
  });
}
