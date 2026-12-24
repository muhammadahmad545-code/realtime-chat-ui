/** Background and letter colours for people without a picture and for room tiles. */
const COLOURS = [
  ['#8fd3d6', '#0b3a3e'],
  ['#f0b48a', '#40200a'],
  ['#efd98f', '#40310a'],
  ['#2c6b66', '#e9f6f4'],
  ['#a9d3ae', '#16361f'],
  ['#b1cbea', '#132f4c'],
  ['#d9b8dd', '#3c1a42'],
  ['#a8503a', '#fff1ec'],
] as const;

/** The same name always gets the same colours. */
export function coloursOf(name: string) {
  let hash = 7;
  for (const char of name.toLowerCase()) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return COLOURS[hash % COLOURS.length]!;
}
