import { API_URL, ApiError, problem } from './api';

/** Without any progress for this long, the connection is too bad for a file. */
const STUCK_MS = 60_000;
export const TOO_SLOW =
  'Your connection is too slow for this file. Try again on a better one.';

/** Sends a file and tells how far it is, which `fetch` cannot do. */
export function upload<T>(
  path: string,
  token: string,
  form: FormData,
  {
    signal,
    onProgress,
  }: { signal: AbortSignal; onProgress: (share: number) => void },
): Promise<T> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    let timer = 0;
    const fail = (error: Error) => {
      clearTimeout(timer);
      signal.removeEventListener('abort', stop);
      reject(error);
    };
    const stop = () => {
      request.abort();
      fail(new DOMException('Cancelled', 'AbortError'));
    };
    const alive = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        request.abort();
        fail(new ApiError(TOO_SLOW, 408));
      }, STUCK_MS);
    };
    if (signal.aborted) return stop();
    signal.addEventListener('abort', stop);
    request.upload.onprogress = ({ loaded, total }) => {
      alive();
      if (total) onProgress(loaded / total);
    };
    request.onerror = () =>
      fail(new ApiError('Cannot reach the server. Check your connection.', 0));
    request.onload = () => {
      let data: unknown = null;
      try {
        data = JSON.parse(request.responseText);
      } catch {
        // Not from our server. The status says enough.
      }
      const { status } = request;
      if (status < 200 || status > 299) {
        return fail(new ApiError(problem(status, data), status));
      }
      clearTimeout(timer);
      signal.removeEventListener('abort', stop);
      resolve(data as T);
    };
    request.open('POST', API_URL + path);
    request.setRequestHeader('Authorization', `Bearer ${token}`);
    alive();
    request.send(form);
  });
}
