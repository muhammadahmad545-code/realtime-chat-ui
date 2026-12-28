/** The same hours of every day without notifications, in minutes since midnight. */
export interface QuietHours {
  from: number;
  to: number;
  zone: string;
}

/** What the clock on the wall shows in a time zone, in minutes since midnight. */
function minutesIn(zone: string, now: Date): number {
  try {
    const [hour, minute] = new Intl.DateTimeFormat('en-GB', {
      timeZone: zone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .format(now)
      .split(':')
      .map(Number);
    return hour! * 60 + minute!;
  } catch {
    // An old browser may not know that zone.
    return now.getHours() * 60 + now.getMinutes();
  }
}

/** Is it that time of the day now? The hours can go past midnight. */
export function isQuiet(
  { from, to, zone }: QuietHours,
  now = new Date(),
): boolean {
  const minutes = minutesIn(zone, now);
  return from < to
    ? minutes >= from && minutes < to
    : minutes >= from || minutes < to;
}

/** No notifications at this moment: they are paused, or it is that time of the day. */
export const isPaused = (
  pausedUntil: string | null,
  quietHours: QuietHours | null,
) =>
  (!!pausedUntil && Date.parse(pausedUntil) > Date.now()) ||
  (!!quietHours && isQuiet(quietHours));

/** "Asia/Karachi" is Karachi to people. */
export const placeOf = (zone: string) =>
  zone.split('/').at(-1)!.replaceAll('_', ' ');
export const zoneHere = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** What a field for a time shows, and what it says. */
export const toTimeField = (minutes: number) =>
  [Math.floor(minutes / 60), minutes % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
export function fromTimeField(text: string): number | null {
  const [, hour, minute] = /^(\d\d):(\d\d)/.exec(text) ?? [];
  return hour ? Number(hour) * 60 + Number(minute) : null;
}
