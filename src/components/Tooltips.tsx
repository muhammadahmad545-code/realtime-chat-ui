import { useEffect, useRef } from 'react';

/** Buttons that only have a picture say what they do; others can add `data-tip`. */
const MARKED = '[data-tip], .icon-button[aria-label]';
const WAIT_MS = 350;
/** Going from one button to the next, the second one answers at once. */
const STILL_LOOKING_MS = 400;
/** Of a long link, enough to see where it leads. */
const MAX_LENGTH = 160;
const GAP = 8;
const EDGE = 8;

function placeAt(box: HTMLElement, target: Element) {
  const at = target.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = box;
  const above = at.top - height - GAP;
  const left = at.left + at.width / 2 - width / 2;
  box.style.top = `${above < EDGE ? at.bottom + GAP : above}px`;
  box.style.left = `${Math.max(EDGE, Math.min(left, innerWidth - width - EDGE))}px`;
}

/**
 * Says what a button does, for the mouse and for the keyboard. There is one for the whole
 * app, and it reads the same words a screen reader does, so no button can be forgotten.
 */
export default function Tooltips() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current!;
    let target: Element | null = null;
    let timer = 0;
    let hiddenAt = -Infinity;
    /** Went there with the keyboard; closing a dialog also puts the focus somewhere. */
    let byKey = false;
    const hide = () => {
      clearTimeout(timer);
      if (box.hidden) return;
      box.hidden = true;
      // Older browsers show it as a normal element, behind an open dialog.
      box.hidePopover?.();
      hiddenAt = performance.now();
    };
    const show = () => {
      const text =
        target?.getAttribute('data-tip') || target?.getAttribute('aria-label');
      if (!text || !target?.isConnected) return;
      box.textContent =
        text.length > MAX_LENGTH ? `${text.slice(0, MAX_LENGTH)}…` : text;
      box.hidden = false;
      box.showPopover?.();
      placeAt(box, target);
    };
    const aimAt = (next: Element | null) => {
      if (next === target) return;
      hide();
      target = next;
      if (!next) return;
      const looking = performance.now() - hiddenAt < STILL_LOOKING_MS;
      timer = window.setTimeout(show, looking ? 0 : WAIT_MS);
    };
    const markedAt = ({ target }: Event) =>
      target instanceof Element ? target.closest(MARKED) : null;

    const over = (event: PointerEvent) => {
      // A finger has already pressed the button by then.
      if (event.pointerType === 'mouse') aimAt(markedAt(event));
    };
    const focus = (event: FocusEvent) => {
      const marked = markedAt(event);
      if (byKey && marked?.matches(':focus-visible')) aimAt(marked);
    };
    const leave = () => aimAt(null);
    const press = () => {
      byKey = false;
      hide();
    };
    const key = (event: KeyboardEvent) => {
      byKey = event.key === 'Tab' || event.key.startsWith('Arrow');
      hide();
    };
    const events = {
      pointerover: over,
      focusin: focus,
      focusout: leave,
      // Pressed: it is known by now. It comes again after leaving the button.
      pointerdown: press,
      keydown: key,
      scroll: hide,
    };
    const names = Object.keys(events) as (keyof typeof events)[];
    for (const name of names) {
      document.addEventListener(name, events[name] as EventListener, true);
    }
    document.documentElement.addEventListener('pointerleave', leave);
    return () => {
      hide();
      for (const name of names) {
        document.removeEventListener(name, events[name] as EventListener, true);
      }
      document.documentElement.removeEventListener('pointerleave', leave);
    };
  }, []);
  // The button has the same words for a screen reader.
  return (
    <div
      ref={ref}
      hidden
      popover="manual"
      aria-hidden="true"
      className="tooltip"
    />
  );
}
