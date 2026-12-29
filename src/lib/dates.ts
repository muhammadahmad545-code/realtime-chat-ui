import { choiceOf } from './choices';

/** From here on a day needs its year. */
const MONTHS_AGO = 300;

const daysAgo = (date: Date) => {
  const midnight = (d: Date) =>
    Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return (midnight(new Date()) - midnight(date)) / 86_400_000;
};

export function clockTime(iso: string): string {
  const clock = choiceOf('clock');
  return new Date(iso).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
    hourCycle: clock === 'device' ? undefined : clock,
  });
}

export function dayName(iso: string): string {
  const date = new Date(iso);
  const ago = daysAgo(date);
  if (ago === 0) return 'Today';
  if (ago === 1) return 'Yesterday';
  if (ago === -1) return 'Tomorrow';
  return date.toLocaleDateString([], {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: Math.abs(ago) > MONTHS_AGO ? 'numeric' : undefined,
  });
}

/** Short form for the room list. */
export function shortTime(iso: string): string {
  const date = new Date(iso);
  const ago = daysAgo(date);
  if (ago === 0) return clockTime(iso);
  if (ago < 7) return date.toLocaleDateString([], { weekday: 'short' });
  return date.toLocaleDateString([], {
    day: 'numeric',
    month: 'short',
    year: ago > MONTHS_AGO ? 'numeric' : undefined,
  });
}

/** When something ends: the hour is enough today, later the day matters too. */
export function untilTime(iso: string): string {
  const date = new Date(iso);
  if (date.toDateString() === new Date().toDateString()) return clockTime(iso);
  const day = date.toLocaleDateString([], {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return `${day}, ${clockTime(iso)}`;
}

/** "5 min ago", for lists where the age matters more than the hour. */
export function timeAgo(iso: string): string {
  const minutes = Math.floor((Date.now() - Date.parse(iso)) / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h ago`;
  return shortTime(iso);
}

/** "Last seen 5 min ago", or with the day when it is longer ago. */
export function lastSeen(iso: string): string {
  const fresh = Date.now() - Date.parse(iso) < 60 * 60_000;
  return `Last seen ${fresh ? timeAgo(iso).toLowerCase() : inSentence(iso)}`;
}

/** How long a recording is: 67 seconds are "1:07". */
export const duration = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString([], {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

/** "Tomorrow, 9:00 AM" */
export const momentName = (iso: string) => `${dayName(iso)}, ${clockTime(iso)}`;

/** The same inside a sentence: "goes out tomorrow, 9:00 AM". */
export const inSentence = (iso: string) =>
  momentName(iso).replace(/^(?=Today|Tomorrow|Yesterday)./, (letter) =>
    letter.toLowerCase(),
  );

/** "5:00 PM to 8:00 PM", or "5:00 PM until Friday, January 1, 8:00 PM". */
export function timeSpan(startsAt: string, endsAt: string | null): string {
  const start = clockTime(startsAt);
  if (!endsAt) return start;
  const sameDay =
    new Date(startsAt).toDateString() === new Date(endsAt).toDateString();
  return sameDay
    ? `${start} to ${clockTime(endsAt)}`
    : `${start} until ${inSentence(endsAt)}`;
}

/** What a field for date and time wants: the time here, without a zone. */
export function toLocalInput(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  const day = [
    String(date.getFullYear()).padStart(4, '0'),
    two(date.getMonth() + 1),
    two(date.getDate()),
  ].join('-');
  return `${day}T${two(date.getHours())}:${two(date.getMinutes())}`;
}

const inOneHour = (now = new Date()) => new Date(now.getTime() + 60 * 60_000);

/**
 * The smallest id a message of this moment can have: ids begin with the second they were
 * made in. So the server can find a day without knowing any message of it.
 */
export const idAt = (date: Date) =>
  Math.max(0, Math.floor(date.getTime() / 1000))
    .toString(16)
    .padStart(8, '0')
    .padEnd(24, '0');

export const isAhead = (date: Date) => date.getTime() > Date.now();

export function greeting(now = new Date()): string {
  const hour = now.getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  return hour >= 12 && hour < 18 ? 'Good afternoon' : 'Good evening';
}

/** A full hour, some days from today. */
export const atHour = (hour: number, ahead: number, now = new Date()) =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead, hour);

/** Times that people often choose for something that is not today. */
export const usualTimes = (now = new Date()): [string, Date][] => [
  ['In one hour', inOneHour(now)],
  ['Tomorrow morning', atHour(9, 1, now)],
  ['Next Monday', atHour(9, (8 - now.getDay()) % 7 || 7, now)],
];

const YEAR_MS = 365 * 24 * 60 * 60_000;
/** Why the server would not take this time, or an empty text. */
export function timeProblem(time: Date, now = Date.now()): string {
  if (!(time.getTime() > now)) return 'Choose a time in the future.';
  return time.getTime() > now + YEAR_MS
    ? 'Choose a time within the next year.'
    : '';
}
