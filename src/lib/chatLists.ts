import type { RoomSummary } from './types';

export const MAX_NAME = 24;
/** One chat can be on this many of your lists. */
export const MOST_LISTS = 5;

/** The names of all your lists, in the order of the alphabet. */
export const listNamesOf = (rooms: RoomSummary[]): string[] =>
  [...new Set(rooms.flatMap(({ lists }) => lists))].toSorted((a, b) =>
    a.localeCompare(b),
  );

/** The same name, whatever the size of its letters. */
export const findName = (names: string[], wanted: string) =>
  names.find((name) => name.toLowerCase() === wanted.toLowerCase());
