import { describe, expect, it } from 'vitest';
import {
  applyUpdate,
  catchUp,
  listNames,
  mentionAt,
  mergeMessages,
  seenBy,
  splitLinks,
  splitText,
  toRoomName,
  toRows,
  keepPlaces,
  titleOf,
} from './messages';
import type { FoundRoom, Message } from './types';

const message = (id: number, values: Partial<Message> = {}): Message => ({
  _id: String(id).padStart(4, '0'),
  room: 'r',
  sender: 'ann',
  name: 'Ann',
  avatar: null,
  content: `${id}`,
  image: null,
  replyTo: null,
  mentions: [],
  reactions: [],
  clientId: null,
  editedAt: null,
  deleted: false,
  pinned: false,
  createdAt: new Date(2026, 0, 5, 12, id).toISOString(),
  ...values,
});
const ids = (list: Message[]) => list.map((m) => Number(m._id));

describe('message lists', () => {
  it('merges without doubles, oldest first', () => {
    const a = [message(1), message(3)];
    expect(ids(mergeMessages(a, [message(2), message(3)]))).toEqual([1, 2, 3]);
  });

  it('adds what was missed while offline', () => {
    const result = catchUp(
      [message(1), message(2)],
      [message(2), message(3)],
      true,
    );
    expect(ids(result.messages)).toEqual([1, 2, 3]);
    expect(result.replaced).toBe(false);
  });

  it('starts again instead of hiding a gap', () => {
    const result = catchUp([message(1)], [message(8), message(9)], true);
    expect(ids(result.messages)).toEqual([8, 9]);
    expect(result.replaced).toBe(true);
  });
});

describe('rows', () => {
  it('groups messages in a row from one person within five minutes', () => {
    const rows = toRows([
      message(1),
      message(2),
      message(3, { sender: 'bob' }),
      message(20, { sender: 'bob' }),
    ]);
    expect(rows.map((r) => [r.first, r.last])).toEqual([
      [true, false],
      [false, true],
      [true, true],
      [true, true],
    ]);
  });

  it('starts a new group and a heading at midnight', () => {
    const at = (day: number, h: number, m: number) =>
      new Date(2026, 0, day, h, m).toISOString();
    const rows = toRows([
      message(1, { createdAt: at(5, 23, 59) }),
      message(2, { createdAt: at(6, 0, 1) }),
    ]);
    expect(rows.map((r) => [r.newDay, r.first])).toEqual([
      [true, true],
      [true, true],
    ]);
  });
});

describe('seen', () => {
  it('lists people who read this far, without the sender', () => {
    const readers = { ann: '0009', bob: '0002', cat: '0001' };
    expect(seenBy(message(2), readers)).toEqual(['bob']);
  });

  it('writes names as a sentence', () => {
    expect(listNames(['Ann'])).toBe('Ann');
    expect(listNames(['Ann', 'Bob'])).toBe('Ann and Bob');
    expect(listNames(['Ann', 'Bob', 'Cat'])).toBe('Ann, Bob and Cat');
    expect(listNames(['Ann', 'Bob', 'Cat', 'Dan'])).toBe(
      'Ann, Bob and 2 others',
    );
  });
});

describe('room names', () => {
  it.each([
    ['Book Club!', 'book-club'],
    ['  --x--  ', 'x'],
    ['a'.repeat(40), 'a'.repeat(30)],
    [`${'a'.repeat(29)} b`, 'a'.repeat(29)],
    ['!!!', ''],
  ])('%s becomes "%s"', (typed, name) => {
    expect(toRoomName(typed)).toBe(name);
  });
});

describe('links', () => {
  const links = (text: string) =>
    splitLinks(text).flatMap((part) => part.href ?? []);

  it('leaves the full stop out of the link and keeps all the text', () => {
    const text = 'See https://a.example/x?y=1. Or (https://b.example/z), ok?';
    expect(links(text)).toEqual([
      'https://a.example/x?y=1',
      'https://b.example/z',
    ]);
    expect(
      splitLinks(text)
        .map((p) => p.text)
        .join(''),
    ).toBe(text);
  });

  it('keeps brackets that belong to the address', () => {
    const wiki = 'https://en.wikipedia.org/wiki/Java_(software)';
    expect(links(`${wiki} is good`)).toEqual([wiki]);
  });

  it('never links to code', () => {
    expect(links('javascript:alert(1) data:text/html,x')).toEqual([]);
  });
});

describe('changed messages', () => {
  it('replaces the message and the quotes of it', () => {
    const quote = {
      _id: '0001',
      sender: 'ann',
      name: 'Ann',
      content: '1',
      hasImage: false,
      deleted: false,
    };
    const list = [message(1), message(2, { replyTo: quote }), message(3)];
    const result = applyUpdate(
      list,
      message(1, { content: '', deleted: true }),
    );
    expect(result[0]!.deleted).toBe(true);
    expect(result[1]!.replyTo).toMatchObject({ content: '', deleted: true });
    expect(result[2]).toBe(list[2]);
  });
});

describe('mentions', () => {
  it('marks only people who were really mentioned', () => {
    expect(splitText('hi @Ann, not @bob', ['ann'])).toEqual([
      { text: 'hi ' },
      { text: '@Ann', mention: 'ann' },
      { text: ', not @bob' },
    ]);
  });
  it('does not mix up similar names, addresses or links', () => {
    expect(splitText('@ann-b @ann', ['ann', 'ann-b'])).toEqual([
      { text: '@ann-b', mention: 'ann-b' },
      { text: ' ' },
      { text: '@ann', mention: 'ann' },
    ]);
    expect(splitText('me@ann', ['ann'])).toEqual([{ text: 'me@ann' }]);
    const link = splitText('https://a.com/@ann', ['ann']);
    expect(link).toHaveLength(1);
    expect(link[0]!.href).toBeTruthy();
  });
  it('finds the name being typed before the cursor', () => {
    expect(mentionAt('hey @an', 7)).toBe('an');
    expect(mentionAt('@', 1)).toBe('');
    expect(mentionAt('hey @an more', 12)).toBeNull();
    expect(mentionAt('mail@an', 7)).toBeNull();
  });
});

it('a newer list of rooms keeps the places of the ones on screen', () => {
  const rooms = (...names: string[]) =>
    names.map((name) => ({ name }) as FoundRoom);
  const names = (list: FoundRoom[]) => list.map((room) => room.name);
  expect(
    names(keepPlaces(rooms('a', 'b', 'c'), rooms('new', 'c', 'a'))),
  ).toEqual(['new', 'a', 'c']);
  expect(names(keepPlaces([], rooms('b', 'a')))).toEqual(['b', 'a']);
});

it('a conversation is called after the other person', () => {
  const ann = { username: 'ann', name: 'Ann Lee', avatar: null, status: '' };
  expect(titleOf({ name: 'dm.1', person: ann })).toBe('Ann Lee');
  expect(titleOf({ name: 'general', person: null })).toBe('#general');
});
