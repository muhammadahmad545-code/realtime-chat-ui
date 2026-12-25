import { describe, expect, it } from 'vitest';
import { toCalendar } from './calendar';

describe('calendar file', () => {
  const file = (name: string, place = '') =>
    toCalendar({
      id: 'abc',
      name,
      startsAt: '2030-01-31T18:00:00.000Z',
      place,
      url: 'https://example.com/chat/general?message=abc',
    });

  it('has the time in UTC, an hour long', () => {
    const lines = file('Dinner', 'At home').split('\r\n');
    expect(lines).toContain('DTSTART:20300131T180000Z');
    expect(lines).toContain('DTEND:20300131T190000Z');
    expect(lines).toContain('LOCATION:At home');
    expect(lines.at(-1)).toBe('');
  });

  it('keeps special signs from becoming lines of their own', () => {
    const text = file('Tea; cake, \\ and\r\nBEGIN:VALARM');
    expect(text).toContain('SUMMARY:Tea\\; cake\\, \\\\ and\\nBEGIN:VALARM');
    expect(text.split('\r\n')).not.toContain('BEGIN:VALARM');
    expect(text).not.toContain('LOCATION');
  });

  it('folds long lines at 75 bytes without cutting a letter', () => {
    const name = 'رات کا کھانا 🎉 '.repeat(12).trim();
    const text = file(name);
    const bytes = (line: string) => new TextEncoder().encode(line).length;
    expect(Math.max(...text.split('\r\n').map(bytes))).toBeLessThanOrEqual(75);
    expect(text.replaceAll('\r\n ', '')).toContain(`SUMMARY:${name}`);
  });
});
