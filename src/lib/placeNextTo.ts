import type { CSSProperties } from 'react';
import { isWide } from './useMedia';

const GAP = 4;
const EDGE = 8;

/** Puts a menu next to its button on a wide screen; the phone style is in index.css. */
export function placeNextTo(
  button: DOMRect,
  /** How far the menu starts to the left of the button. */
  shift = 110,
): CSSProperties | undefined {
  if (!isWide()) return undefined;
  const above = button.top > innerHeight / 2;
  const space = above ? button.top : innerHeight - button.bottom;
  return {
    left: Math.max(EDGE, Math.min(button.left - shift, innerWidth - 340)),
    right: 'auto',
    top: above ? 'auto' : button.bottom + GAP,
    bottom: above ? innerHeight - button.top + GAP : 'auto',
    // On a low screen a long menu scrolls.
    maxHeight: space - GAP - EDGE,
    overflowY: 'auto',
  };
}
