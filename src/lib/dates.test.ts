import { describe, expect, it } from 'vitest';
import {
  clockTime,
  greeting,
  idAt,
  timeSpan,
  toLocalInput,
  usualTimes,
  shortTime,
} from './dates';

const usual = (name: string, now: Date) =>
  usualTimes(now).find(([words]) => words === name)![1];

describe('times for messages that are sent later', () => {
  it('are written the way the field wants them, and read back the same', () => {
    const date = new Date(2026, 0, 5, 7, 3);
    expect(toLocalInput(date)).toBe('2026-01-05T07:03');
    expect(new Date(toLocalInput(date))).toEqual(date);
  });

  it('suggest the next hour, the next morning and the next Monday', () => {
    const sunday = new Date(2026, 0, 31 + 1, 23, 30); // 1 February 2026
    expect(sunday.getDay()).toBe(0);
    expect(toLocalInput(usual('In one hour', sunday))).toBe('2026-02-02T00:30');
    expect(toLocalInput(usual('Tomorrow morning', sunday))).toBe(
      '2026-02-02T09:00',
    );
    expect(toLocalInput(usual('Next Monday', sunday))).toBe('2026-02-02T09:00');
    const monday = new Date(2026, 1, 2, 8, 0);
    expect(toLocalInput(usual('Next Monday', monday))).toBe('2026-02-09T09:00');
  });
});

it('an event says when it ends, with the day only when that is another one', () => {
  const at = (day: number, hour: number) =>
    new Date(2026, 5, day, hour).toISOString();
  expect(timeSpan(at(1, 17), null)).toBe(clockTime(at(1, 17)));
  expect(timeSpan(at(1, 17), at(1, 20))).toBe(
    `${clockTime(at(1, 17))} to ${clockTime(at(1, 20))}`,
  );
  expect(timeSpan(at(1, 17), at(2, 20))).toMatch(/ until .*2.*, /);
});

it('the greeting fits the hour', () => {
  const at = (hour: number) => greeting(new Date(2026, 0, 5, hour));
  expect([4, 5, 12, 18].map(at)).toEqual([
    'Good evening',
    'Good morning',
    'Good afternoon',
    'Good evening',
  ]);
});

it('a moment becomes the first id of that second', () => {
  expect(idAt(new Date('2026-01-05T00:00:00Z'))).toBe(
    '695aff000000000000000000',
  );
  // Before there were any computers.
  expect(idAt(new Date('1950-01-01'))).toBe('0'.repeat(24));
});

it('says the year of a day that is long ago', () => {
  const old = new Date(Date.now() - 400 * 86_400_000);
  const recent = new Date(Date.now() - 60 * 86_400_000);
  const year = (date: Date) => String(date.getFullYear());
  expect(shortTime(old.toISOString())).toContain(year(old));
  expect(shortTime(recent.toISOString())).not.toContain(year(recent));
});
