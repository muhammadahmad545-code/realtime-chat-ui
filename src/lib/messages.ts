import { duration } from './dates';
import { GAMES } from './games';
import type {
  CallRecord,
  ChatEvent,
  ChatName,
  FoundRoom,
  Message,
  Quote,
  Role,
  RoomDetails,
  RoomSummary,
  User,
} from './types';

/** The address of a conversation between two people starts like this. */
export const isDirect = (room: string) => room.startsWith('dm.');

/** What to call a group or a conversation. */
export const titleOf = (room: ChatName) =>
  room.person?.name ?? (room.title || room.name);

/** Your notes to yourself. */
export const isOwnNotes = (room: Pick<ChatName, 'person'>, me: string) =>
  room.person?.username === me;

export const RANK: Record<Role, number> = { member: 0, admin: 1, owner: 2 };

/** Those with a higher role may take away what someone wrote. */
export function runsOver(room: RoomDetails | null, username: string): boolean {
  if (!room) return false;
  const theirs = room.members.find(({ user }) => user.username === username);
  return RANK[room.role] > RANK[theirs?.role ?? 'member'];
}

/** In some groups only the owner and admins write. */
export const mayWrite = ({
  adminsOnly,
  role,
}: Pick<RoomSummary, 'adminsOnly' | 'role'>) =>
  !adminsOnly || role !== 'member';

/** The sender of messages whose account is gone. */
export const GONE = '[deleted]';

/**
 * A newer list of public groups, without moving the ones someone may be about to click:
 * they keep their places, and new ones come first.
 */
export function keepPlaces(old: FoundRoom[], next: FoundRoom[]): FoundRoom[] {
  const place = new Map(old.map((room, i) => [room.name, i]));
  const at = (room: FoundRoom) => place.get(room.name) ?? -1;
  return next.toSorted((a, b) => at(a) - at(b));
}

/** Joins two lists of messages: each one once, oldest first. */
export function mergeMessages(a: Message[], b: Message[]): Message[] {
  const byId = new Map([...a, ...b].map((message) => [message._id, message]));
  // MongoDB ids start with the time, so their order is the order of sending.
  return [...byId.values()].sort((x, y) => (x._id < y._id ? -1 : 1));
}

/**
 * Adds the newest page after a reconnect. If so much was missed that the page does not
 * reach back to what we have, the old part is dropped: a silent gap would be worse.
 */
export function catchUp(
  current: Message[],
  latest: Message[],
  hasMore: boolean,
): { messages: Message[]; replaced: boolean } {
  const last = current.at(-1);
  const connects =
    !hasMore || (last && latest.some((message) => message._id === last._id));
  return connects
    ? { messages: mergeMessages(current, latest), replaced: !current.length }
    : { messages: latest, replaced: true };
}

/** What an answer shows of the message it answers. */
export const toQuote = (message: Message): Quote => ({
  _id: message._id,
  sender: message.sender,
  name: message.name,
  content: message.content,
  hasImage: !!message.image,
  hasVoice: !!message.voice,
  hasPoll: !!message.poll,
  hasEvent: !!message.event,
  hasSticker: !!message.sticker,
  hasList: !!message.list,
  hasLocation: !!message.location,
  hasContact: !!message.contact,
  hasCall: !!message.call,
  hasGame: !!message.game,
  hasBill: !!message.bill,
  once: !!message.once,
  file: message.file?.name ?? null,
  deleted: message.deleted,
});

/** Puts in the new version of a message, also where other messages quote it. */
export const applyUpdate = (list: Message[], changed: Message): Message[] =>
  list.map((message) =>
    message._id === changed._id
      ? changed
      : message.replyTo?._id === changed._id
        ? { ...message, replyTo: toQuote(changed) }
        : message,
  );

/** A message you chose, as it is now. Null when it was deleted. */
export function newestOf(list: Message[], chosen: Message | null) {
  const now = chosen && (list.find(({ _id }) => _id === chosen._id) ?? chosen);
  return now?.deleted ? null : now;
}

/** Someone has a new name or picture. Their name can be in many parts of a message. */
export function withUser(message: Message, user: User): Message {
  const { username, name, avatar } = user;
  const put = <T extends { username: string }>(one: T): T =>
    one.username === username ? { ...one, name, avatar } : one;
  const { sender, replyTo, contact, game, bill, list } = message;
  return {
    ...message,
    ...(sender === username && { name, avatar }),
    replyTo: replyTo?.sender === username ? { ...replyTo, name } : replyTo,
    contact: contact && put(contact),
    game: game && { ...game, players: game.players.map(put) },
    bill: bill && {
      ...bill,
      payer: bill.payer && put(bill.payer),
      shares: bill.shares.map((one) => ({ ...one, user: put(one.user) })),
    },
    list: list && {
      items: list.items.map((item) => ({
        ...item,
        done: item.done && put(item.done),
      })),
    },
  };
}

/** Messages that disappeared: these, or all up to one after someone deleted the chat. */
export interface Gone {
  room: string;
  ids: string[];
  upTo?: string;
}
export const isGone = ({ ids, upTo = '' }: Gone, id: string) =>
  id <= upTo || ids.includes(id);

/** Takes out messages that disappeared, also where others quote them. */
export function withoutGone(list: Message[], gone: Gone): Message[] {
  return list
    .filter((message) => !isGone(gone, message._id))
    .map((message) =>
      message.replyTo && isGone(gone, message.replyTo._id)
        ? { ...message, replyTo: null }
        : message,
    );
}

/** How long messages may stay, by hours. */
export const KEEP_TIMES: Record<number, string> = {
  24: 'one day',
  168: '7 days',
  720: '30 days',
};

/** Stands for all people of a group after an @. */
export const EVERYONE = 'everyone';

const LEAD = 30;

/** The part of a text around what was searched for, split so that it can be marked. */
export function snippet(text: string, wanted: string) {
  const at = text.toLowerCase().indexOf(wanted.toLowerCase());
  if (at < 0 || !wanted) return { before: text, match: '', after: '' };
  const end = at + wanted.length;
  // Start at a word, not in the middle of one.
  const from = at > LEAD ? text.indexOf(' ', at - LEAD) + 1 : 0;
  const start = from > at ? at : from;
  return {
    before: (start ? '… ' : '') + text.slice(start, at),
    match: text.slice(at, end),
    after: text.slice(end),
  };
}

const GROUP_MS = 5 * 60_000;

interface MessageRow {
  message: Message;
  /** First of several messages in a row from one person: shows name and picture. */
  first: boolean;
  /** Last of them: shows the time. */
  last: boolean;
}

const dayOf = (message: Message) => new Date(message.createdAt).toDateString();

/** The messages of each day, and which of them belong together. */
export function toDays(
  messages: Message[],
): { day: string; rows: MessageRow[] }[] {
  const together = (a?: Message, b?: Message) =>
    !!a &&
    !!b &&
    a.sender === b.sender &&
    !b.replyTo &&
    dayOf(a) === dayOf(b) &&
    Date.parse(b.createdAt) - Date.parse(a.createdAt) < GROUP_MS;

  const days: ReturnType<typeof toDays> = [];
  messages.forEach((message, i) => {
    const day = dayOf(message);
    if (days.at(-1)?.day !== day) days.push({ day, rows: [] });
    days.at(-1)!.rows.push({
      message,
      first: !together(messages[i - 1], message),
      last: !together(message, messages[i + 1]),
    });
  });
  return days;
}

/** Who has read up to this message, apart from its sender. */
export function seenBy(
  message: Message,
  readers: Record<string, string>,
): string[] {
  return Object.keys(readers)
    .filter((name) => name !== message.sender && readers[name]! >= message._id)
    .sort();
}

/** "Ann", "Ann and Bob", "Ann, Bob and 3 others" */
export function listNames(names: string[]): string {
  if (names.length <= 2) return names.join(' and ');
  if (names.length === 3) return `${names[0]}, ${names[1]} and ${names[2]}`;
  return `${names[0]}, ${names[1]} and ${names.length - 2} others`;
}

/** Tidies the address of a group that someone typed: "Book Club!" becomes "book-club". */
export function toAddress(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-/, '')
    .slice(0, 30)
    .replace(/-$/, '');
}

export interface TextPart {
  text: string;
  href?: string;
  mention?: string;
  code?: 'line' | 'block';
  bold?: true;
  italic?: true;
  strike?: true;
}

const CODE = /```\n?([^]+?)\n?```|`([^`\n]+)`/g;
/** Stands for one letter of a link, a name or code while looking for styles. */
const FIXED = '\uE000';
const STYLES = { '*': 'bold', _: 'italic', '~': 'strike' } as const;
// Only around whole words, so "5*3*2" and "my_file_name" stay as they are.
const STYLED =
  /(?<![\p{L}\p{N}\uE000])([*_~])(?!\s|\1)([^\n]*?\S)\1(?![\p{L}\p{N}\uE000])/gu;
const HAS_WORDS = /[\p{L}\p{N}\p{Extended_Pictographic}\uE000]/u;

/**
 * Splits a message into plain text, links, the names of mentioned people, and text in
 * *bold*, _italic_, ~crossed out~ or `code`.
 */
export function splitText(text: string, mentions: string[] = []): TextPart[] {
  /** The text in order. Nothing inside a fixed piece is a style. */
  const pieces: { from: number; to: number; fixed?: TextPart }[] = [];
  let end = 0;
  const add = (length: number, fixed?: TextPart) =>
    pieces.push({ from: end, to: (end += length), fixed });
  const addWords = (words: string) => {
    for (const part of splitNames(words, mentions)) {
      const fixed = part.href || part.mention ? part : undefined;
      add(part.text.length, fixed);
    }
  };
  for (const match of text.matchAll(CODE)) {
    addWords(text.slice(end, match.index));
    const [all, block, line] = match;
    add(all.length, {
      text: block ?? line!,
      code: block === undefined ? 'line' : 'block',
    });
  }
  addWords(text.slice(end));

  const masked = pieces
    .map(({ from, to, fixed }) =>
      fixed ? FIXED.repeat(to - from) : text.slice(from, to),
    )
    .join('');
  const parts: TextPart[] = [];
  const show = (from: number, to: number, look: Partial<TextPart>) => {
    for (const piece of pieces) {
      const start = Math.max(from, piece.from);
      const stop = Math.min(to, piece.to);
      if (start < stop) {
        parts.push({
          ...(piece.fixed ?? { text: text.slice(start, stop) }),
          ...look,
        });
      }
    }
  };
  const walk = (from: number, to: number, look: Partial<TextPart>) => {
    let at = from;
    for (const match of masked.slice(from, to).matchAll(STYLED)) {
      const [all, mark, inside] = match;
      if (!HAS_WORDS.test(inside!)) continue;
      const start = from + match.index;
      show(at, start, look);
      at = start + all.length;
      walk(start + 1, at - 1, {
        ...look,
        [STYLES[mark as keyof typeof STYLES]]: true,
      });
    }
    show(at, to, look);
  };
  walk(0, text.length, {});
  return parts;
}

/** The same text without the signs for bold and so on. */
export const plainText = (text: string) =>
  splitText(text)
    .map((part) => part.text)
    .join('');

/** How a call went, for the one who called or for the other. */
export function callText({ video, result }: CallRecord, mine = false) {
  const kind = video ? 'video call' : 'voice call';
  if (result === 'missed' && !mine) return `Missed ${kind}`;
  const name = video ? 'Video call' : 'Voice call';
  if (result === 'answered') return name;
  const how = {
    missed: 'no answer',
    declined: 'declined',
    failed: 'could not connect',
  }[result];
  return `${name}, ${how}`;
}

/** How much of what is new here should catch your eye. None in a muted chat. */
export const loudCount = ({
  notify,
  archived,
  unread,
  mentions,
}: Pick<RoomSummary, 'notify' | 'archived' | 'unread' | 'mentions'>) =>
  notify === 'off' ? 0 : notify === 'all' && !archived ? unread : mentions;

/** Only a call you missed is something new to you. */
export const isNews = ({ call }: Pick<Message, 'call'>) =>
  !call || call.result === 'missed';

type Parts = 'voice' | 'poll' | 'event' | 'file' | 'sticker';
type NewParts = 'list' | 'location' | 'contact' | 'call' | 'sender';
type LastParts = 'game' | 'bill' | 'once';

/** A message in one line, for lists and notifications. */
export function preview(
  message: Pick<Message, 'content'> &
    Partial<Pick<Message, Parts | NewParts | LastParts>>,
  /** Whoever reads it, if that makes a difference. */
  me?: string,
) {
  const text = plainText(message.content);
  if (message.voice) {
    return `Voice message (${duration(message.voice.seconds)})`;
  }
  if (message.sticker) return 'Sticker';
  if (message.location) return 'Location';
  if (message.contact) return `Contact: ${message.contact.name}`;
  if (message.call) {
    const { call, sender } = message;
    return callText(call, !!me && sender === me);
  }
  if (message.file) {
    return text ? `${message.file.name}: ${text}` : message.file.name;
  }
  if (message.event) return `Event: ${text}`;
  if (message.list) return `Checklist: ${text}`;
  if (message.bill) return `Bill: ${text}`;
  if (message.game) return GAMES[message.game.kind].name;
  if (message.once) {
    return text ? `One-time picture: ${text}` : 'One-time picture';
  }
  return message.poll ? `Poll: ${text}` : text || 'Picture';
}

/** What others work with, or what only belongs to this chat, stays in it. */
export const canForward = (message: Message) =>
  !message.poll &&
  !message.event &&
  !message.list &&
  !message.call &&
  !message.game &&
  !message.bill &&
  !message.once;

/** People already answered a question, and a forwarded text is not your own. */
export const canEdit = (message: Message) =>
  canForward(message) &&
  !message.deleted &&
  !message.voice &&
  !message.sticker &&
  !message.location &&
  !message.contact &&
  !message.forwarded;

/** An event stays on the lists for three hours after it began, for late people. */
export const isOver = (event: ChatEvent, now = Date.now()) =>
  (event.endsAt
    ? Date.parse(event.endsAt)
    : Date.parse(event.startsAt) + 3 * 60 * 60_000) < now;

const EMOJI =
  /^(\p{RI}\p{RI}|[#*\d]\uFE0F?\u20E3|\p{Extended_Pictographic}(\uFE0F|\p{EMod}|\u200D\p{Extended_Pictographic}|[\u{E0020}-\u{E007F}])*)$/u;
const MOST_BIG = 5;

/** How many emoji a message has when there is nothing else in it, up to five. Else 0. */
export function onlyEmoji(text: string): number {
  // Longer texts are not worth taking apart.
  if (!text || text.length > 100 || !('Segmenter' in Intl)) return 0;
  const letters = [...new Intl.Segmenter().segment(text)]
    .map(({ segment }) => segment)
    .filter((letter) => letter.trim());
  return letters.length <= MOST_BIG && letters.every((l) => EMOJI.test(l))
    ? letters.length
    : 0;
}

/** Is there something to celebrate? */
export const celebrates = (text: string) =>
  /[🎉🎊🥳]|\bcongrat(s|ulations)\b|\bhappy (birthday|new year)\b/iu.test(text);

/** Something in it is waiting for you. */
export const isNew = (room: RoomSummary) => room.unread > 0 || room.marked;

/** Chats you keep on top come first; the others stay in their order. */
export const keptFirst = (rooms: RoomSummary[]) =>
  rooms.toSorted((a, b) => Number(b.top) - Number(a.top));

/** Splits a message into plain text, web links and the names of mentioned people. */
function splitNames(text: string, mentions: string[]): TextPart[] {
  const parts = splitLinks(text);
  if (!mentions.length) return parts;
  const names = mentions
    // The longest first, so "@ann-b" is not read as "@ann".
    .toSorted((a, b) => b.length - a.length)
    .map((name) => name.replace(/[.]/g, '\\.'))
    .join('|');
  const pattern = new RegExp(`(?<![\\w@.-])@(${names})(?![\\w-])`, 'gi');
  return parts.flatMap((part) => {
    if (part.href) return part;
    const found: TextPart[] = [];
    let end = 0;
    for (const match of part.text.matchAll(pattern)) {
      if (match.index > end) {
        found.push({ text: part.text.slice(end, match.index) });
      }
      const mention = mentions.find(
        (name) => name.toLowerCase() === match[1]!.toLowerCase(),
      );
      found.push({ text: match[0], mention });
      end = match.index + match[0].length;
    }
    if (end < part.text.length) found.push({ text: part.text.slice(end) });
    return found;
  });
}

/** The unfinished "@name" just before the cursor, to suggest people for. */
export function mentionAt(text: string, caret: number): string | null {
  return (
    /(?:^|[^\w@.-])@([\w.-]{0,20})$/.exec(text.slice(0, caret))?.[1] ?? null
  );
}

// URL.canParse is missing in browsers from before 2023.
function isAddress(text: string): boolean {
  try {
    return !!new URL(text);
  } catch {
    return false;
  }
}

// Characters that take up no space or look like one, such as a zero-width space.
const INVISIBLE = /[\p{Default_Ignorable_Code_Point}\p{Cf}\p{Cc}\p{Z}\u2800]/gu;

/** Is there nothing to see in it? The server does not accept such a message. */
/** "1 member", "12 members" */
export const membersText = (count: number) =>
  `${count} ${count === 1 ? 'member' : 'members'}`;

/** Whether what someone looks for is in one of these. */
export const matches = (wanted: string, ...texts: (string | undefined)[]) =>
  texts.some((text) => text?.toLowerCase().includes(wanted.toLowerCase()));

export const isBlank = (text: string) => !text.replace(INVISIBLE, '');

/** With a full stop, unless there is something like it already. */
export const sentence = (text: string) =>
  /[.!?…]$/.test(text) ? text : `${text}.`;

/** Splits a message into plain text and web links. */
export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let end = 0;
  for (const match of text.matchAll(/https?:\/\/[^\s<>"]+/gi)) {
    // A full stop, bracket or style sign right after a link belongs to the sentence.
    const url = match[0].replace(/[.,!?;:'"*~]+$|\)+[.,!?;:*~]*$/, (tail) =>
      tail.startsWith(')') && match[0].includes('(') ? tail.slice(0, 1) : '',
    );
    if (!isAddress(url)) continue;
    if (match.index > end) parts.push({ text: text.slice(end, match.index) });
    parts.push({ text: url, href: url });
    end = match.index + url.length;
  }
  if (end < text.length) parts.push({ text: text.slice(end) });
  return parts;
}

/** In a private group only the owner and admins can. */
export const mayInvite = (room: RoomDetails) =>
  room.role !== 'member' || room.visibility === 'public';

/** Letters in the name of a group. */
export const MAX_TITLE = 50;

/** Something from another person that came after this message. */
export const isNewSince = (message: Message, id: string, me: string) =>
  message._id > id &&
  message.sender !== me &&
  !message.deleted &&
  isNews(message);

/** Behind your own name, in the chat with your notes. */
const YOU = ' (you)';

/** Someone's new name or picture in the conversation with them. */
export const withPerson = <T extends { person: User | null }>(
  room: T,
  user: User,
): T =>
  room.person?.username === user.username
    ? {
        ...room,
        // In your notes to yourself the server adds this to your name.
        person: room.person.name.endsWith(YOU)
          ? { ...user, name: user.name + YOU }
          : user,
      }
    : room;
