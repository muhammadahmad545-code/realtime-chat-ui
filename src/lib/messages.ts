import type { FoundRoom, Message, User } from './types';

/** A conversation between two people is a room whose name starts like this. */
export const isDirect = (room: string) => room.startsWith('dm.');

/** What to call a room or a conversation. */
export const titleOf = (room: { name: string; person: User | null }) =>
  room.person ? room.person.name : `#${room.name}`;

/** The sender of messages whose account is gone. */
export const GONE = '[deleted]';

/**
 * A newer list of public rooms, without moving the rooms someone may be about to click:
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

/** Puts in the new version of a message, also where other messages quote it. */
export function applyUpdate(list: Message[], changed: Message): Message[] {
  return list.map((message) => {
    if (message._id === changed._id) return changed;
    if (message.replyTo?._id !== changed._id) return message;
    return {
      ...message,
      replyTo: {
        ...message.replyTo,
        content: changed.content,
        hasImage: !!changed.image,
        deleted: changed.deleted,
      },
    };
  });
}

const GROUP_MS = 5 * 60_000;

export interface MessageRow {
  message: Message;
  /** Set on the first message of a day. */
  newDay: boolean;
  /** First of several messages in a row from one person: shows name and picture. */
  first: boolean;
  /** Last of them: shows the time. */
  last: boolean;
}

export function toRows(messages: Message[]): MessageRow[] {
  const day = (message: Message) => new Date(message.createdAt).toDateString();
  const together = (a?: Message, b?: Message) =>
    !!a &&
    !!b &&
    a.sender === b.sender &&
    !b.replyTo &&
    day(a) === day(b) &&
    Date.parse(b.createdAt) - Date.parse(a.createdAt) < GROUP_MS;

  return messages.map((message, i) => {
    const before = messages[i - 1];
    return {
      message,
      newDay: !before || day(before) !== day(message),
      first: !together(before, message),
      last: !together(message, messages[i + 1]),
    };
  });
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

/** Turns what someone typed into a valid room name: "Book Club!" becomes "book-club". */
export function toRoomName(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-/, '')
    .slice(0, 30)
    .replace(/-$/, '');
}

export type TextPart = { text: string; href?: string; mention?: string };

/** Splits a message into plain text, web links and the names of mentioned people. */
export function splitText(text: string, mentions: string[] = []): TextPart[] {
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

/** Splits a message into plain text and web links. */
export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let end = 0;
  for (const match of text.matchAll(/https?:\/\/[^\s<>"]+/g)) {
    // A full stop or bracket right after a link belongs to the sentence.
    const url = match[0].replace(/[.,!?;:'"]+$|\)+[.,!?;:]*$/, (tail) =>
      tail.startsWith(')') && match[0].includes('(') ? tail.slice(0, 1) : '',
    );
    if (!URL.canParse(url)) continue;
    if (match.index > end) parts.push({ text: text.slice(end, match.index) });
    parts.push({ text: url, href: url });
    end = match.index + url.length;
  }
  if (end < text.length) parts.push({ text: text.slice(end) });
  return parts;
}
