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
  graphite: 'Graphite',
};
export type Colour = keyof typeof COLOURS;
export const BACKDROPS = {
  plain: 'Plain',
  dots: 'Dots',
  squares: 'Squares',
  stripes: 'Stripes',
  waves: 'Waves',
  glow: 'Glow',
  aurora: 'Northern lights',
  sunrise: 'Sunrise',
};
export type Backdrop = keyof typeof BACKDROPS;
export const SIZES = {
  small: 'Small',
  normal: 'Normal',
  large: 'Large',
  larger: 'Larger',
};
export type Size = keyof typeof SIZES;

export interface Look {
  theme: Theme;
  colour: Colour;
  backdrop: Backdrop;
  size: Size;
}
/** What it is without a choice. That is not stored. */
const USUAL: Look = {
  theme: 'system',
  colour: 'petrol',
  backdrop: 'glow',
  size: 'normal',
};
const PARTS = Object.keys(USUAL) as (keyof Look)[];
const KNOWN = {
  theme: ['light', 'dark'],
  colour: Object.keys(COLOURS),
  backdrop: Object.keys(BACKDROPS),
  size: Object.keys(SIZES),
};
const keyOf = (part: keyof Look) => `realtime-chat.${part}`;

const saved = <Part extends keyof Look>(part: Part): Look[Part] => {
  const value = store.get(keyOf(part));
  return value && KNOWN[part].includes(value)
    ? (value as Look[Part])
    : USUAL[part];
};

/** What the messages stand on, where a chat has nothing of its own. */
export const usualBackdrop = () => saved('backdrop');

/** The choices in the settings. public/theme.js applies them, before the page shows. */
export function useLook() {
  const [look, setLook] = useState<Look>(() => ({
    theme: saved('theme'),
    colour: saved('colour'),
    backdrop: saved('backdrop'),
    size: saved('size'),
  }));
  const change = (next: Partial<Look>) => {
    const now = { ...look, ...next };
    for (const part of PARTS) {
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
    root.dataset.size = now.size;
    setLook(now);
  };
  return [look, change] as const;
}
