import { ApiError } from './api';
import type { Call } from './chat';
import { clockTime, longDate } from './dates';
import { saveFile } from './files';
import { gameState } from './games';
import { preview } from './messages';
import { money } from './money';
import type { HistoryPage, Message } from './types';

const PAGE = 100;
const MOST = 20_000;
const WAIT_MS = 5000;

/** What a message says, with everything that is more than one line on the screen. */
function linesOf(message: Message, me: string): string[] {
  const { content, poll, event, list, location, bill, game } = message;
  if (message.deleted) return ['Deleted message'];
  const named = poll || event || list || bill || message.file || message.once;
  return [
    content && !named ? content : preview(message, me),
    ...(poll?.options ?? []).map(
      ({ text, users }) => `- ${text}: ${users.length}`,
    ),
    ...(list?.items ?? []).map(
      ({ text, done }) => `- [${done ? 'x' : ' '}] ${text}`,
    ),
    ...(event
      ? [
          `- ${longDate(event.startsAt)}, ${clockTime(event.startsAt)}`,
          ...(event.place ? [`- ${event.place}`] : []),
        ]
      : []),
    ...(bill
      ? [bill.payer ? `- ${bill.payer.name} paid the bill` : '- Not paid yet']
      : []),
    ...(bill?.shares ?? []).map(
      ({ user, amount, paid }) =>
        `- ${user.name}: ${money(amount, bill!.currency)}${paid ? ', paid' : ', not paid yet'}`,
    ),
    ...(location
      ? [`- https://www.google.com/maps?q=${location.lat},${location.lng}`]
      : []),
    ...(game ? [`- ${gameState(game, me)}`] : []),
  ];
}

/** A chat as plain text, oldest first. */
export function chatText(
  title: string,
  messages: Message[],
  me: string,
  whole = true,
): string {
  const lines = [
    title,
    `Saved from Realtime Chat on ${longDate(new Date().toISOString())}`,
    ...(whole ? [] : [`Only the newest ${messages.length} messages`]),
  ];
  let day = '';
  for (const message of messages) {
    const date = longDate(message.createdAt);
    if (date !== day) lines.push('', (day = date));
    const [first, ...others] = linesOf(message, me);
    const time = clockTime(message.createdAt);
    lines.push(`${time}  ${message.name}: ${first}`);
    lines.push(...others.map((line) => `    ${line}`));
  }
  // Windows shows letters like é wrongly without the mark at the start.
  return `\uFEFF${lines.join('\r\n').replace(/\r?\n/g, '\r\n')}\r\n`;
}

/** Puts everything you can read in a chat into a text file. Made on this device. */
export async function saveChat(
  call: Call,
  room: string,
  title: string,
  me: string,
) {
  let messages: Message[] = [];
  let hasMore = true;
  while (hasMore && messages.length < MOST) {
    const before = messages[0] ? `&before=${messages[0]._id}` : '';
    try {
      const page = await call<HistoryPage>(
        `/chat/${room}?limit=${PAGE}${before}`,
      );
      messages = [...page.messages, ...messages];
      hasMore = page.hasMore && page.messages.length > 0;
    } catch (error) {
      const tooFast = error instanceof ApiError && error.status === 429;
      if (!tooFast) throw error;
      await new Promise((next) => setTimeout(next, WAIT_MS));
    }
  }
  const text = chatText(title, messages, me, !hasMore);
  const name = title.replace(/[\\/:*?"<>|\p{Cc}]/gu, ' ').trim() || 'Chat';
  saveFile(`${name}.txt`, new Blob([text], { type: 'text/plain' }));
}
