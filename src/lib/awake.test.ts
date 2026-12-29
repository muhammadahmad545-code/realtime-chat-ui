import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const load = async (answers: (boolean | Error)[]) => {
  vi.resetModules();
  const ask = vi.fn(() => {
    const next = answers.length > 1 ? answers.shift()! : answers[0]!;
    return next instanceof Error
      ? Promise.reject(next)
      : Promise.resolve(new Response('', { status: next ? 200 : 503 }));
  });
  vi.stubGlobal('fetch', ask);
  vi.stubGlobal('navigator', { onLine: true });
  return { ...(await import('./awake')), ask };
};

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('asks once when the server is there', async () => {
  const { wake, mayBeAsleep, ask } = await load([true]);
  expect(mayBeAsleep()).toBe(true);
  // Several who ask at the same time share one answer.
  expect(await Promise.all([wake('/health'), wake('/health')])).toEqual([
    true,
    true,
  ]);
  expect(ask).toHaveBeenCalledTimes(1);
  expect(mayBeAsleep()).toBe(false);
});

it('asks again until a sleeping server is up', async () => {
  const { wake, mayBeAsleep, ask } = await load([
    new TypeError('Failed to fetch'),
    false,
    true,
  ]);
  const up = wake('/health');
  await vi.runAllTimersAsync();
  expect(await up).toBe(true);
  expect(ask).toHaveBeenCalledTimes(3);
  expect(mayBeAsleep()).toBe(false);
});

it('gives up after a while, and can be asked again', async () => {
  const { wake, mayBeAsleep, ask } = await load([false]);
  const up = wake('/health');
  await vi.runAllTimersAsync();
  expect(await up).toBe(false);
  // Waiting did not help, so nobody waits that long again.
  expect(mayBeAsleep()).toBe(false);
  const before = ask.mock.calls.length;
  void wake('/health');
  expect(ask.mock.calls.length).toBe(before + 1);
});
