import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { request } from './api';

const answer = (body: BodyInit | null, status = 200) =>
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(body, { status })));
/** The first half arrives, and then it breaks off. */
const half = (error: Error) =>
  new ReadableStream({
    start(stream) {
      stream.enqueue(new TextEncoder().encode('[{"name":'));
      stream.error(error);
    },
  });
beforeEach(() => void vi.stubGlobal('navigator', { onLine: true }));
afterEach(() => vi.unstubAllGlobals());

it('gives what the server answered, also nothing', async () => {
  answer('{"a":1}');
  expect(await request('/')).toEqual({ a: 1 });
  answer(null, 204);
  expect(await request('/')).toBeNull();
});

it('never takes half an answer for an empty one', async () => {
  const abort = new AbortController();
  abort.abort();
  const stopped = new DOMException('stopped', 'AbortError');
  answer(half(stopped));
  await expect(request('/', { signal: abort.signal })).rejects.toBe(stopped);
  vi.stubGlobal('fetch', () =>
    Promise.resolve(new Response(half(new TypeError('network error')))),
  );
  await expect(request('/')).rejects.toMatchObject({ status: 0 });
});

it('sends again what a sleeping server did not get', async () => {
  vi.resetModules();
  const fresh = await import('./api');
  let calls = 0;
  vi.stubGlobal('fetch', () =>
    ++calls === 1
      ? Promise.reject(new TypeError('Failed to fetch'))
      : Promise.resolve(new Response('{"a":1}')),
  );
  expect(await fresh.request('/', { method: 'POST' })).toEqual({ a: 1 });
  // The failed one, the question if it is awake, and once more.
  expect(calls).toBe(3);
  // It was awake, so whoever loses the connection now gets to know that.
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('network error')));
  await expect(fresh.request('/')).rejects.toMatchObject({ status: 0 });
});

it('does not trust a page that is not from the server', async () => {
  answer('<html>Sign in to the hotel network</html>');
  await expect(request('/')).rejects.toMatchObject({ status: 0 });
  answer('<html>Bad gateway</html>', 502);
  await expect(request('/')).rejects.toMatchObject({ status: 502 });
});
