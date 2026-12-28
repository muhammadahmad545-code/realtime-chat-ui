import { useEffect, type RefObject } from 'react';
import { useSteady } from './useSteady';

/** Closes something with a click anywhere else, or with Escape. */
export function useCloseOutside(
  open: boolean,
  /** Always the same list. */
  inside: RefObject<HTMLElement | null>[],
  onClose: () => void,
) {
  const steady = useSteady({ onClose });
  useEffect(() => {
    if (!open) return;
    let outside = false;
    const press = (event: PointerEvent) => {
      const path = event.composedPath();
      // A dialog on top of it does not count: it may belong to it.
      outside =
        !inside.some((part) => path.includes(part.current!)) &&
        !path.some((part) => part instanceof HTMLDialogElement);
    };
    const click = (event: MouseEvent) => {
      const selecting = getSelection()?.isCollapsed === false;
      // A link already leads somewhere else.
      const link = event
        .composedPath()
        .some((part) => part instanceof HTMLAnchorElement);
      if (outside && !selecting && !link) steady.onClose();
      outside = false;
    };
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      const { target } = event;
      // The browser empties a search box first.
      const clears =
        target instanceof HTMLInputElement &&
        target.type === 'search' &&
        target.value;
      if (!clears) steady.onClose();
    };
    window.addEventListener('pointerdown', press);
    window.addEventListener('click', click);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('pointerdown', press);
      window.removeEventListener('click', click);
      window.removeEventListener('keydown', key);
    };
  }, [open, inside, steady]);
}
