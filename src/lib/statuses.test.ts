import { describe, expect, it } from 'vitest';
import {
  beginAt,
  isUnseen,
  itemAt,
  othersFirst,
  secondsFor,
  withProfile,
} from './statuses';
import type { PersonStatuses, Status } from './types';

const person = (
  username: string,
  seen: Record<string, boolean>,
  mine = false,
): PersonStatuses => ({
  user: { username, name: username, avatar: null, status: '' },
  mine,
  items: Object.entries(seen).map(
    ([_id, seen]) => ({ _id, seen, text: '' }) as Status,
  ),
});
const ann = person('ann', { id1: true, id3: false, id5: false });

describe('statuses', () => {
  it('follow a new name, also of those who looked', () => {
    const mine = person('me', { x: true }, true);
    mine.items[0]!.seenBy = [{ user: ann.user, at: '' }];
    const now = { ...ann.user, name: 'Ann S.' };
    const [me, her] = withProfile([mine, ann], now);
    expect(me!.user).toEqual(mine.user);
    expect(me!.items[0]!.seenBy![0]!.user.name).toBe('Ann S.');
    expect(her!.user.name).toBe('Ann S.');
    expect(her!.items[0]!.seenBy).toBeNull();
  });

  it('put people with something new first, without yourself', () => {
    const all = [
      person('me', { x: false }, true),
      person('bob', { x: true }),
      ann,
    ];
    expect(othersFirst(all).map(({ user }) => user.username)).toEqual([
      'ann',
      'bob',
    ]);
    expect(isUnseen(ann)).toBe(true);
  });

  it('begin at the first one you have not seen', () => {
    expect(beginAt(ann)).toBe('id3');
    expect(beginAt(person('bob', { a: true, b: true }))).toBe('a');
  });

  it('go on with the next one when the one you look at is deleted', () => {
    expect(itemAt(ann, 'id2')._id).toBe('id3');
    expect(itemAt(ann, 'id9')._id).toBe('id5');
  });

  it('stay longer when there is more to read', () => {
    expect(secondsFor({ text: '' })).toBe(5);
    expect(secondsFor({ text: 'x'.repeat(300) })).toBe(20);
  });
});
