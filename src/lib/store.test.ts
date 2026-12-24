import { afterEach, expect, test, vi } from 'vitest';
import { forgetKept, hasUnsaved, keptFor } from './kept';
import { isBlank, sentence } from './messages';
import { store } from './store';

afterEach(() => {
  vi.unstubAllGlobals();
  forgetKept();
});

test('things are kept in memory when the storage is blocked', () => {
  vi.stubGlobal('localStorage', {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('blocked');
    },
    removeItem: () => {
      throw new Error('blocked');
    },
  });
  store.set('a', '1');
  expect(store.get('a')).toBe('1');
  store.remove('a');
  expect(store.get('a')).toBeNull();
});

test('drafts are kept for the same person only', () => {
  keptFor('ann').drafts.set('room', 'Hello');
  expect(hasUnsaved()).toBe(true);
  expect(keptFor('ann').drafts.get('room')).toBe('Hello');
  expect(keptFor('bob').drafts.size).toBe(0);
  expect(hasUnsaved()).toBe(false);
});

test('text that nobody can see is empty', () => {
  expect(isBlank(' \u200b\u2800\n')).toBe(true);
  expect(isBlank('\u200b.')).toBe(false);
  expect(isBlank('👍')).toBe(false);
});

test('a sentence ends with one full stop', () => {
  expect(sentence('Too late')).toBe('Too late.');
  expect(sentence('Too late.')).toBe('Too late.');
  expect(sentence('Really?')).toBe('Really?');
});
