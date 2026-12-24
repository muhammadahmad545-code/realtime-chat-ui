import { describe, expect, it } from 'vitest';
import { atNine, inOneHour, toLocalInput } from './dates';

describe('times for messages that are sent later', () => {
  it('are written the way the field wants them, and read back the same', () => {
    const date = new Date(2026, 0, 5, 7, 3);
    expect(toLocalInput(date)).toBe('2026-01-05T07:03');
    expect(new Date(toLocalInput(date))).toEqual(date);
  });

  it('suggest the next hour, the next morning and the next Monday', () => {
    const sunday = new Date(2026, 0, 31 + 1, 23, 30); // 1 February 2026
    expect(sunday.getDay()).toBe(0);
    expect(toLocalInput(inOneHour(sunday))).toBe('2026-02-02T00:30');
    expect(toLocalInput(atNine('tomorrow', sunday))).toBe('2026-02-02T09:00');
    expect(toLocalInput(atNine('monday', sunday))).toBe('2026-02-02T09:00');
    const monday = new Date(2026, 1, 2, 8, 0);
    expect(toLocalInput(atNine('monday', monday))).toBe('2026-02-09T09:00');
  });
});
