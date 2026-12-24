export const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:3000'
).replace(/\/$/, '');

/** Pictures and recordings. */
export const imageUrl = (id: string) => `${API_URL}/images/${id}`;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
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

  let response: Response;
  try {
    response = await fetch(API_URL + path, {
      method,
      headers,
      signal,
      keepalive,
      body: isForm ? body : body && JSON.stringify(body),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError('Cannot reach the server. Check your connection.', 0);
  }

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok)
    throw new ApiError(problem(response, data), response.status);
  return data as T;
}

function problem(response: Response, data: unknown): string {
  if (response.status === 413) return 'That file is too big (3 MB at most).';
  const message = (data as { message?: string | string[] } | null)?.message;
  // Too busy or full, which our server explains. Other problems are only in its log.
  const explained = [503, 507].includes(response.status) && message;
  if (response.status >= 500 && !explained) {
    return 'Something went wrong on the server. Please try again.';
  }
  // Our own limits explain themselves; the general one does not.
  if (response.status === 429 && /Throttler/.test(String(message))) {
    return 'Too many tries. Please wait a few minutes.';
  }
  return (
    (Array.isArray(message) ? message[0] : message) ??
    'Something went wrong. Please try again.'
  );
}
