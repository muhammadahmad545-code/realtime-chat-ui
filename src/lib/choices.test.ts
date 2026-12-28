import { readFileSync } from 'node:fs';
import { afterEach, expect, test, vi } from 'vitest';
import {
  choiceOf,
  choose,
  forget,
  keepPhoto,
  keepPhotoOnlyFor,
  usualBackdrop,
} from './choices';
import { clockTime } from './dates';
import { fromTimeField, isQuiet, toTimeField } from './quiet';
import { MADE, RINGS, RINGTONES, SOUNDS } from './sounds';
import { store } from './store';
import { BACKDROPS, COLOURS, LETTERS, SHAPES } from './theme';

afterEach(() => vi.unstubAllGlobals());
const browser = () => {
  const kept = new Map<string, string>();
  const localStorage = {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  };
  vi.stubGlobal('localStorage', localStorage);
  vi.stubGlobal('window', {});
  return kept;
};

test('only what differs from the usual is stored', () => {
  const kept = browser();
  expect(choiceOf('colour')).toBe('petrol');
  choose('colour', 'red');
  choose('volume', 80);
  choose('movement', false);
  expect([...kept]).toEqual([
    ['realtime-chat.colour', 'red'],
    ['realtime-chat.volume', '80'],
    ['realtime-chat.movement', 'off'],
  ]);
  expect(choiceOf('volume')).toBe(80);
  expect(choiceOf('movement')).toBe(false);
  choose('colour', 'petrol');
  forget(['volume', 'movement']);
  expect(kept.size).toBe(0);
  expect(choiceOf('movement')).toBe(true);
});

test('nonsense in the storage does not count', () => {
  browser();
  for (const [name, value] of [
    ['colour', 'toString'],
    ['volume', 'loud'],
    ['hue', '361'],
    ['sound', 'yes'],
    ['photo', 'https://example.com/x.png'],
    ['quick', '👍 👍 😂 😮 🎉 🙏'],
  ]) {
    store.set(`realtime-chat.${name}`, value!);
  }
  expect(choiceOf('colour')).toBe('petrol');
  expect(choiceOf('volume')).toBe(50);
  expect(choiceOf('hue')).toBe(200);
  expect(choiceOf('sound')).toBe(false);
  expect(choiceOf('photo')).toBe('');
  expect(choiceOf('quick').split(' ')).toHaveLength(6);
});

test('without a photo there is no photo behind the chats', () => {
  browser();
  choose('backdrop', 'photo');
  expect(usualBackdrop()).toBe('glow');
  choose('photo', 'data:image/jpeg;base64,x');
  expect(usualBackdrop()).toBe('photo');
});

test('a photo is only for the person who chose it', () => {
  const kept = browser();
  keepPhoto('data:image/jpeg;base64,x', 'ann');
  keepPhotoOnlyFor('ann');
  expect(usualBackdrop()).toBe('photo');
  keepPhotoOnlyFor('bob');
  expect(usualBackdrop()).toBe('glow');
  expect(kept.size).toBe(0);
});

test('the clock shows 12 or 24 hours', () => {
  browser();
  const evening = new Date(2026, 0, 1, 17, 30).toISOString();
  const midnight = new Date(2026, 0, 1, 0, 5).toISOString();
  choose('clock', 'h23');
  expect(clockTime(evening)).toBe('17:30');
  expect(clockTime(midnight)).toBe('00:05');
  choose('clock', 'h12');
  expect(clockTime(evening)).toMatch(/^0?5:30/);
  expect(clockTime(midnight)).toMatch(/^12:05/);
});

test('every look that can be chosen is in the styles', () => {
  const css = readFileSync('src/index.css', 'utf8');
  const missing = Object.entries({
    colour: { ...COLOURS, own: '' },
    backdrop: { ...BACKDROPS, photo: '' },
    letters: LETTERS,
    shape: SHAPES,
  }).flatMap(([part, names]) =>
    Object.keys(names)
      .filter((name) => name !== 'usual')
      .map((name) => `[data-${part}='${name}']`)
      .filter((rule) => !css.includes(rule)),
  );
  expect(missing).toEqual([]);
});

test('every sound is made, and a ringtone is over before it rings again', () => {
  expect(Object.keys(MADE)).toEqual(Object.keys(SOUNDS));
  expect([...Object.keys(RINGS), 'silent']).toEqual(Object.keys(RINGTONES));
  for (const { tune, long = 0.35 } of Object.values(RINGS)) {
    const end = Math.max(...tune.map(([, start]) => start + long));
    expect(end).toBeLessThan(2.3);
  }
  // Two that are the same could not be told apart.
  const notes = Object.values(MADE).map((sound) => JSON.stringify(sound));
  expect(new Set(notes).size).toBe(notes.length);
});

test('quiet hours can go past midnight, where the person lives', () => {
  const night = { from: 22 * 60, to: 7 * 60, zone: 'Asia/Karachi' };
  expect(isQuiet(night, new Date('2026-06-15T16:59:00Z'))).toBe(false);
  expect(isQuiet(night, new Date('2026-06-15T17:00:00Z'))).toBe(true);
  expect(isQuiet(night, new Date('2026-06-15T19:00:00Z'))).toBe(true);
  expect(isQuiet(night, new Date('2026-06-15T02:00:00Z'))).toBe(false);
  expect(toTimeField(7 * 60 + 5)).toBe('07:05');
  expect(fromTimeField('22:30')).toBe(1350);
  expect(fromTimeField('')).toBeNull();
});
