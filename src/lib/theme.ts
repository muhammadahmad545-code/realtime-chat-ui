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
  tiny: 'Very small',
  small: 'Small',
  normal: 'Normal',
  bigger: 'A bit larger',
  large: 'Large',
  larger: 'Very large',
  huge: 'Extra large',
  most: 'Largest',
};
export type Size = keyof typeof SIZES;
export const LETTERS = {
  usual: 'As usual',
  device: 'Like my device',
  clean: 'Clean',
  modern: 'Modern',
  round: 'Round',
  playful: 'Playful',
  easy: 'Easy to read',
  book: 'Like a book',
  elegant: 'Elegant',
  comic: 'Comic',
  hand: 'Handwriting',
  typewriter: 'Typewriter',
};
export const SHAPES = {
  usual: 'As usual',
  round: 'Very round',
  square: 'Square',
};
export const SPACES = {
  least: 'Very close',
  tight: 'Closer together',
  usual: 'As usual',
  wide: 'More space',
  widest: 'A lot of space',
};
export const CLOCKS = {
  device: 'Like my device',
  h12: '12 hours (5:30 PM)',
  h23: '24 hours (17:30)',
};
