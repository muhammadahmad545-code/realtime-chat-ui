/** An event as a file that every calendar app can open (RFC 5545). */
export function toCalendar({
  id,
  name,
  startsAt,
  place,
  url,
}: {
  id: string;
  name: string;
  startsAt: string;
  place: string;
  url: string;
}): string {
  const time = (date: Date) => date.toISOString().replace(/[-:]|\.\d+/g, '');
  const start = new Date(startsAt);
  const end = new Date(start.getTime() + 60 * 60_000);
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
    `DTSTART:${time(start)}`,
    `DTEND:${time(end)}`,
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
