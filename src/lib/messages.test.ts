import { describe, expect, it } from 'vitest';
import {
  applyUpdate,
  callText,
  canEdit,
  canForward,
  celebrates,
  isNews,
  isOver,
  onlyEmoji,
  catchUp,
  keptFirst,
  snippet,
  withoutGone,
  listNames,
  mentionAt,
  mergeMessages,
  plainText,
  preview,
  seenBy,
  splitLinks,
  splitText,
  toAddress,
  toDays,
  toQuote,
  keepPlaces,
  titleOf,
} from './messages';
import type { CallResult, FoundRoom, Message, RoomSummary } from './types';

const message = (id: number, values: Partial<Message> = {}): Message => ({
  _id: String(id).padStart(4, '0'),
  room: 'r',
  sender: 'ann',
  name: 'Ann',
  avatar: null,
  content: `${id}`,
  image: null,
  voice: null,
  file: null,
  sticker: null,
  poll: null,
  event: null,
  list: null,
  location: null,
  contact: null,
  call: null,
  game: null,
  bill: null,
  once: null,
  about: null,
  forwarded: false,
  replyTo: null,
  mentions: [],
  everyone: false,
  expiresAt: null,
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
    const [today] = toDays([
      message(1),
      message(2),
      message(3, { sender: 'bob' }),
      message(20, { sender: 'bob' }),
    ]);
    expect(today?.rows.map((r) => [r.first, r.last])).toEqual([
      [true, false],
      [false, true],
      [true, true],
      [true, true],
    ]);
  });

  it('starts a new group and a heading at midnight', () => {
    const at = (day: number, h: number, m: number) =>
      new Date(2026, 0, day, h, m).toISOString();
    const days = toDays([
      message(1, { createdAt: at(5, 23, 59) }),
      message(2, { createdAt: at(6, 0, 1) }),
    ]);
    expect(days.map(({ rows }) => rows.map((r) => r.first))).toEqual([
      [true],
      [true],
    ]);
    expect(toDays([])).toEqual([]);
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
    expect(toAddress(typed)).toBe(name);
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
    const first = message(1);
    const list = [first, message(2, { replyTo: toQuote(first) }), message(3)];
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

it('a newer list of groups keeps the places of the ones on screen', () => {
  const rooms = (...names: string[]) =>
    names.map((name) => ({ name }) as FoundRoom);
  const names = (list: FoundRoom[]) => list.map((room) => room.name);
  expect(
    names(keepPlaces(rooms('a', 'b', 'c'), rooms('new', 'c', 'a'))),
  ).toEqual(['new', 'a', 'c']);
  expect(names(keepPlaces([], rooms('b', 'a')))).toEqual(['b', 'a']);
});

it('a conversation is called after the other person, a group by its name', () => {
  const ann = { username: 'ann', name: 'Ann Lee', avatar: null, status: '' };
  expect(titleOf({ name: 'dm.1', title: '', person: ann })).toBe('Ann Lee');
  const group = { name: 'family-x1', title: 'Our family', person: null };
  expect(titleOf(group)).toBe('Our family');
  // Made before groups had names of their own.
  expect(titleOf({ ...group, title: '' })).toBe('family-x1');
});

describe('text styles', () => {
  /** Written as marks around the text, to read the result easily. */
  const styled = (text: string, mentions?: string[]) =>
    splitText(text, mentions)
      .map((p) => {
        const marks = [
          p.bold && 'b',
          p.italic && 'i',
          p.strike && 's',
          p.code,
          p.href && 'link',
          p.mention && 'name',
        ].filter(Boolean);
        return marks.length ? `[${marks.join(' ')}:${p.text}]` : p.text;
      })
      .join('');

  it.each([
    ['*bold* and _italic_ and ~gone~', '[b:bold] and [i:italic] and [s:gone]'],
    ['*all of _this_ is bold*', '[b:all of ][b i:this][b: is bold]'],
    ['(*really*!)', '([b:really]!)'],
    ['*اردو* text', '[b:اردو] text'],
    ['use `npm *run* x` now', 'use [line:npm *run* x] now'],
    ['```\na _b_\n  c\n```', '[block:a _b_\n  c]'],
    ['*run `x`*', '[b:run ][b line:x]'],
    ['*see https://a.com/a_b_c*', '[b:see ][b link:https://a.com/a_b_c]'],
  ])('%s', (text, result) => expect(styled(text)).toBe(result));

  it.each([
    '5*3*2 = 30',
    'my_file_name',
    'a * b * c',
    '*not\nover lines*',
    '** and __ and ~~',
    '*_*',
    'one ` alone',
    '* a list\n* of things',
  ])('leaves "%s" as it is', (text) => expect(styled(text)).toBe(text));

  it('keeps links and names whole', () => {
    expect(styled('https://a.com/_x_/~me~z')).toBe(
      '[link:https://a.com/_x_/~me~z]',
    );
    expect(styled('*hi @a_b_c*', ['a_b_c'])).toBe('[b:hi ][b name:@a_b_c]');
  });

  it('stays fast with many signs', () => {
    const start = performance.now();
    splitText('*a '.repeat(660));
    splitText('*_~'.repeat(660));
    expect(performance.now() - start).toBeLessThan(300);
  });

  it('shows a message in one line without the signs', () => {
    expect(plainText('*Hi* `you`')).toBe('Hi you');
    expect(preview(message(1, { content: '_ok_' }))).toBe('ok');
    expect(preview(message(1, { content: '' }))).toBe('Picture');
    const voice = { id: 'v', seconds: 67 };
    expect(preview(message(1, { content: '', voice }))).toBe(
      'Voice message (1:07)',
    );
    const poll = { options: [], multiple: false, closed: false };
    expect(preview(message(1, { content: 'Where?', poll }))).toBe(
      'Poll: Where?',
    );
    expect(canEdit(message(1, { poll }))).toBe(false);
    expect(canEdit(message(1))).toBe(true);
  });
});

it('takes out messages that disappeared, also from quotes', () => {
  const quoted = message(1);
  const list = [
    quoted,
    message(2, { replyTo: { ...quoted, deleted: false } as never }),
    message(3),
  ];
  const left = withoutGone(list, { room: 'a', ids: ['0001', '0009'] });
  expect(left.map((m) => m._id)).toEqual(['0002', '0003']);
  expect(left[0]!.replyTo).toBeNull();
  expect(left[1]).toBe(list[2]);
  // Someone deleted the chat for themselves.
  const upTo = { room: 'a', ids: [], upTo: '0002' };
  expect(withoutGone(list, upTo).map((m) => m._id)).toEqual(['0003']);
});

it('shows the part of a text that was searched for', () => {
  expect(snippet('Bring the Key', 'key')).toEqual({
    before: 'Bring the ',
    match: 'Key',
    after: '',
  });
  const long = `${'word '.repeat(30)}key is here`;
  const part = snippet(long, 'KEY');
  expect(part.before).toMatch(/^… (word )+$/);
  expect(part.before.length).toBeLessThan(40);
  expect(part.after).toBe(' is here');
  expect(snippet(`${'x'.repeat(90)}key`, 'key').match).toBe('key');
  expect(snippet('nothing', 'key').before).toBe('nothing');
});

it('chats kept on top come first, the rest stays in order', () => {
  const list = [
    ['a', false],
    ['b', true],
    ['c', false],
    ['d', true],
  ].map(([name, top]) => ({ name, top }) as RoomSummary);
  expect(keptFirst(list).map((room) => room.name)).toEqual([
    'b',
    'd',
    'a',
    'c',
  ]);
});

describe('emoji and celebrations', () => {
  it('counts a few emoji without anything else', () => {
    expect(onlyEmoji('🎉')).toBe(1);
    expect(onlyEmoji('👨‍👩‍👧 👍🏽')).toBe(2);
    expect(onlyEmoji('🇵🇰❤️1️⃣')).toBe(3);
    expect(onlyEmoji('🏴󠁧󠁢󠁥󠁮󠁧󠁿')).toBe(1);
    for (const text of ['', ' ', 'ok 👍', '5', '#', '😀😀😀😀😀😀', '©text']) {
      expect([text, onlyEmoji(text)]).toEqual([text, 0]);
    }
  });

  it('knows when there is something to celebrate', () => {
    for (const text of ['🎉', 'Happy Birthday Ann!', 'congrats all']) {
      expect([text, celebrates(text)]).toEqual([text, true]);
    }
    for (const text of ['Hello', 'unhappy birthdays', 'birthday']) {
      expect([text, celebrates(text)]).toEqual([text, false]);
    }
  });
});

describe('events', () => {
  const event = (startsAt: string) => ({
    startsAt,
    endsAt: null as string | null,
    place: '',
    answers: { going: [], maybe: [], no: [] },
    cancelled: false,
  });

  it('are named in lists and cannot be edited', () => {
    const dinner = message(1, {
      content: '*Dinner*',
      event: event('2030-01-01T18:00:00.000Z'),
    });
    expect(preview(dinner)).toBe('Event: Dinner');
    expect(canEdit(dinner)).toBe(false);
  });

  it('are over at the end, or three hours after they began', () => {
    const party = event('2030-01-01T18:00:00.000Z');
    expect(isOver(party, Date.parse('2030-01-01T20:59:00.000Z'))).toBe(false);
    expect(isOver(party, Date.parse('2030-01-01T21:01:00.000Z'))).toBe(true);
    party.endsAt = '2030-01-01T19:00:00.000Z';
    expect(isOver(party, Date.parse('2030-01-01T19:01:00.000Z'))).toBe(true);
  });
});

describe('calls', () => {
  const call = (result: CallResult, video = false) => ({
    video,
    seconds: 0,
    result,
  });

  it('are told differently to the one who called', () => {
    expect(callText(call('missed'), true)).toBe('Voice call, no answer');
    expect(callText(call('missed'), false)).toBe('Missed voice call');
    expect(callText(call('declined', true), true)).toBe('Video call, declined');
    expect(callText(call('failed'))).toBe('Voice call, could not connect');
    const missed = message(1, { call: call('missed'), content: '' });
    expect(preview(missed, 'ann')).toBe('Voice call, no answer');
    expect(preview(missed, 'bob')).toBe('Missed voice call');
  });

  it('are only new to someone who missed one', () => {
    expect(isNews(message(1))).toBe(true);
    expect(isNews(message(1, { call: call('missed') }))).toBe(true);
    expect(isNews(message(1, { call: call('answered') }))).toBe(false);
  });
});

describe('checklists, places and contacts', () => {
  const list = message(1, { content: 'Shopping', list: { items: [] } });
  const place = message(2, { content: '', location: { lat: 1, lng: 2 } });
  const contact = message(3, {
    content: '',
    contact: { username: 'cat', name: 'Cat', avatar: null, status: '' },
  });

  it('have words of their own in the list of chats', () => {
    expect([list, place, contact].map((m) => preview(m))).toEqual([
      'Checklist: Shopping',
      'Location',
      'Contact: Cat',
    ]);
  });

  it('cannot be edited, and a checklist stays where it is', () => {
    expect([list, place, contact].map(canEdit)).toEqual([false, false, false]);
    expect([list, place, contact].map(canForward)).toEqual([false, true, true]);
  });
});
