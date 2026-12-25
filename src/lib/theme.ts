import { useState } from 'react';
import { store } from './store';

export type Theme = 'system' | 'light' | 'dark';
export const COLOURS = {
  petrol: 'Petrol',
  blue: 'Blue',
  violet: 'Violet',
  rose: 'Rose',
  green: 'Green',
  clay: 'Clay',
};
export type Colour = keyof typeof COLOURS;
export const BACKDROPS = {
  plain: 'Plain',
  dots: 'Dots',
  squares: 'Squares',
  stripes: 'Stripes',
  glow: 'Glow',
};
export type Backdrop = keyof typeof BACKDROPS;

export interface Look {
  theme: Theme;
  colour: Colour;
  backdrop: Backdrop;
}
/** What it is without a choice. That is not stored. */
const USUAL: Look = { theme: 'system', colour: 'petrol', backdrop: 'plain' };
const KNOWN = {
  theme: ['light', 'dark'],
  colour: Object.keys(COLOURS),
  backdrop: Object.keys(BACKDROPS),
};
const keyOf = (part: keyof Look) => `realtime-chat.${part}`;

const saved = <Part extends keyof Look>(part: Part): Look[Part] => {
  const value = store.get(keyOf(part));
  return value && KNOWN[part].includes(value)
    ? (value as Look[Part])
    : USUAL[part];
};

/** The choices in the settings. public/theme.js applies them, before the page shows. */
export function useLook() {
  const [look, setLook] = useState<Look>(() => ({
    theme: saved('theme'),
    colour: saved('colour'),
    backdrop: saved('backdrop'),
  }));
  const change = (next: Partial<Look>) => {
    const now = { ...look, ...next };
    for (const part of ['theme', 'colour', 'backdrop'] as const) {
      if (now[part] === USUAL[part]) store.remove(keyOf(part));
      else store.set(keyOf(part), now[part]);
    }
    const root = document.documentElement;
    const dark =
      now.theme === 'system'
        ? matchMedia('(prefers-color-scheme: dark)').matches
        : now.theme === 'dark';
    root.classList.toggle('dark', dark);
    root.dataset.colour = now.colour;
    root.dataset.backdrop = now.backdrop;
    setLook(now);
  };
  return [look, change] as const;
}
