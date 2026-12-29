import { LONG_MS, mayBeAsleep, wake } from './awake';

export const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:3000'
).replace(/\/$/, '');

/** Gets a sleeping server ready while people are still reading. */
export const wakeServer = () => wake(`${API_URL}/health`);

/** Pictures and recordings. */
export const imageUrl = (id: string) => `${API_URL}/images/${id}`;

export const UNREACHABLE = 'Cannot reach the server. Check your connection.';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** For sending a file, with what else belongs to it. */
export function formWith(
  field: string,
  file: Blob,
  name: string,
  more: Record<string, string> = {},
) {
  const form = new FormData();
  Object.entries(more).forEach(([key, text]) => form.append(key, text));
  form.append(field, file, name);
  return form;
}

interface Options {
  method?: string;
  body?: object;
  token?: string;
  signal?: AbortSignal;
  /** Finish it even when the page is closed. */
  keepalive?: boolean;
}

export async function request<T>(path: string, options: Options = {}) {
  const { method = 'GET', body, token, signal, keepalive } = options;
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const isForm = body instanceof FormData;
  if (body && !isForm) headers['Content-Type'] = 'application/json';

  const send = async () => {
    const slow = setTimeout(() => void wakeServer(), LONG_MS);
    try {
      const response = await fetch(API_URL + path, {
        method,
        headers,
        signal,
        keepalive,
        body: isForm ? body : body && JSON.stringify(body),
      });
      // Here as well it can be stopped, or the connection lost: half an answer is none.
      return { response, text: await response.text() };
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new ApiError(UNREACHABLE, 0);
    } finally {
      clearTimeout(slow);
    }
  };
  const { response, text } = await send().catch(async (error) => {
    // It never got to our server when that was still asleep, so once more is safe.
    const wasAsleep = error instanceof ApiError && mayBeAsleep();
    if (!wasAsleep || !(await wakeServer())) throw error;
    signal?.throwIfAborted();
    return send();
  });

  const data = parse(text);
  if (!response.ok)
    throw new ApiError(problem(response.status, data), response.status);
  if (data === undefined) {
    // From something in between, such as the sign-in page of a hotel network.
    throw new ApiError(UNREACHABLE, 0);
  }
  return data as T;
}

/** The same for an answer that is a file. */
export async function requestFile(
  path: string,
  { method, token }: Pick<Options, 'method' | 'token'>,
): Promise<Blob> {
  try {
    const response = await fetch(API_URL + path, {
      method,
      headers: { Authorization: `Bearer ${token}` },
    });
    if (response.ok) return await response.blob();
    const data = parse(await response.text());
    throw new ApiError(problem(response.status, data), response.status);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(UNREACHABLE, 0);
  }
}

/** Some answers are empty on purpose. */
function parse(text: string): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export function problem(status: number, data: unknown): string {
  if (status === 413) return 'That file is too big.';
  const message = (data as { message?: string | string[] } | null)?.message;
  // Too busy or full, which our server explains. Other problems are only in its log.
  const explained = [503, 507].includes(status) && message;
  if (status >= 500 && !explained) {
    return 'Something went wrong on the server. Please try again.';
  }
  // Our own limits explain themselves; the general one does not.
  if (status === 429 && /Throttler/.test(String(message))) {
    return 'Too many tries. Please wait a few minutes.';
  }
  return (
    (Array.isArray(message) ? message[0] : message) ??
    'Something went wrong. Please try again.'
  );
}
