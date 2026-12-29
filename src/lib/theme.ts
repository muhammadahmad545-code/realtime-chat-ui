/** The names of all looks. How they look is in index.css. */
export const THEMES = {
  system: 'Like my device',
  light: 'Light',
  dark: 'Dark',
  black: 'Black',
};
export type Theme = keyof typeof THEMES;
/** The ones that can also be chosen for one chat, or for a status. */
export const COLOURS = {
  petrol: 'Petrol',
  ocean: 'Ocean',
  blue: 'Blue',
  violet: 'Violet',
  purple: 'Purple',
  rose: 'Rose',
  red: 'Red',
  clay: 'Clay',
  gold: 'Gold',
  olive: 'Olive',
  green: 'Green',
  coffee: 'Coffee',
  graphite: 'Graphite',
};
export type Colour = keyof typeof COLOURS;
export const BACKDROPS = {
  plain: 'Plain',
  dots: 'Dots',
  stars: 'Stars',
  bubbles: 'Bubbles',
  squares: 'Squares',
  notebook: 'Notebook',
  stripes: 'Stripes',
  zigzag: 'Zigzag',
  waves: 'Waves',
  glow: 'Glow',
  aurora: 'Northern lights',
  sunrise: 'Sunrise',
  evening: 'Evening',
};
export const SIZES = {
  small: 'Small',
  normal: 'Normal',
  large: 'Large',
  larger: 'Larger',
};
export type Size = keyof typeof SIZES;
export const LETTERS = {
  usual: 'As usual',
  device: 'Like my device',
  book: 'Like a book',
  typewriter: 'Typewriter',
};
export const SHAPES = {
  usual: 'As usual',
  round: 'Very round',
  square: 'Square',
};
export const SPACES = {
  usual: 'As usual',
  tight: 'Closer together',
};
export const CLOCKS = {
  device: 'Like my device',
  h12: '12 hours (5:30 PM)',
  h23: '24 hours (17:30)',
};
