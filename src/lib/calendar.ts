interface CalendarEvent {
  id: string;
  name: string;
  startsAt: string;
  /** An hour later when nobody said. */
  endsAt: string | null;
  place: string;
  /** Leads back to the event in the chat. */
  url: string;
}

const time = (date: Date) => date.toISOString().replace(/[-:]|\.\d+/g, '');
const endOf = ({ startsAt, endsAt }: CalendarEvent) =>
  new Date(endsAt ?? Date.parse(startsAt) + 60 * 60_000);

/** Opens Google Calendar with everything filled in; there it only has to be saved. */
export function toGoogle(event: CalendarEvent): string {
  const { name, startsAt, place, url } = event;
  const query = new URLSearchParams({
    action: 'TEMPLATE',
    text: name,
    dates: `${time(new Date(startsAt))}/${time(endOf(event))}`,
    details: url,
    ...(place && { location: place }),
  });
  return `https://calendar.google.com/calendar/render?${query}`;
}

/** An event as a file that every calendar app can open (RFC 5545). */
export function toCalendar(event: CalendarEvent): string {
  const { id, name, startsAt, place, url } = event;
  const text = (value: string) =>
    value
      .replace(/[\\;,]/g, (sign) => `\\${sign}`)
      .replace(/\r\n|\r|\n/g, '\\n');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Realtime Chat//EN',
    'BEGIN:VEVENT',
    `UID:${id}@realtime-chat`,
    `DTSTAMP:${time(new Date())}`,
    `DTSTART:${time(new Date(startsAt))}`,
    `DTEND:${time(endOf(event))}`,
    `SUMMARY:${text(name)}`,
    ...(place ? [`LOCATION:${text(place)}`] : []),
    `URL:${url}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(fold)
    .join('\r\n');
}

/** A line may have 75 bytes; what is longer goes on after a space. */
function fold(line: string): string {
  const parts: string[] = [];
  let part = '';
  let bytes = 0;
  for (const letter of line) {
    const size = new TextEncoder().encode(letter).length;
    if (bytes + size > 73) {
      parts.push(part);
      part = '';
      bytes = 0;
    }
    part += letter;
    bytes += size;
  }
  return [...parts, part].join('\r\n ');
}
