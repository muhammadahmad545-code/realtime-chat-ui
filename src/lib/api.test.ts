import { afterEach, expect, it, vi } from 'vitest';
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
  answer(half(new TypeError('network error')));
  await expect(request('/')).rejects.toMatchObject({ status: 0 });
});

it('does not trust a page that is not from the server', async () => {
  answer('<html>Sign in to the hotel network</html>');
  await expect(request('/')).rejects.toMatchObject({ status: 0 });
  answer('<html>Bad gateway</html>', 502);
  await expect(request('/')).rejects.toMatchObject({ status: 502 });
});
