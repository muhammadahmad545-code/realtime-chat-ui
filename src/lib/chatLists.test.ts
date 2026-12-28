import { describe, expect, it } from 'vitest';
import { findName, listNamesOf } from './chatLists';
import type { RoomSummary } from './types';

const room = (name: string, lists: string[]) =>
  ({ name, lists }) as RoomSummary;
const rooms = [
  room('a', ['Work']),
  room('b', []),
  room('c', ['Family', 'Work']),
];
describe('your own lists', () => {
  it('are each named once, in order', () => {
    expect(listNamesOf(rooms)).toEqual(['Family', 'Work']);
  });

  it('are the same whatever the size of the letters', () => {
    expect(findName(['Family', 'Work'], 'work')).toBe('Work');
    expect(findName(['Family'], 'Fam')).toBeUndefined();
  });
});
