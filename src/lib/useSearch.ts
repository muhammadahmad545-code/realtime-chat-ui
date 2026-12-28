import { useDebounced } from './useDebounced';
import { useLoad } from './useLoad';

/**
 * What the server finds for a text, a moment after the last letter. Never the answer for
 * the text before: a quick click would choose the wrong one.
 */
export function useSearch<T>(text: string, pathOf: (query: string) => string) {
  const typed = text.trim();
  const query = useDebounced(typed);
  const { data, error, current, reload } = useLoad<T[]>(
    query.length > 1 ? pathOf(encodeURIComponent(query)) : null,
  );
  const isAnswer = typed.length > 1 && typed === query && current;
  return {
    found: isAnswer ? data : null,
    tooShort: typed.length < 2,
    query,
    error,
    reload,
  };
}
