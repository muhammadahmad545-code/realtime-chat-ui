import { lazy, Suspense } from 'react';
import { PARTS } from '../lib/lazy';
import ErrorBoundary from './ErrorBoundary';

const EmojiPanel = lazy(PARTS.emoji);

/** All emoji. They are loaded when somebody opens this for the first time. */
export default function EmojiChoice({
  onPick,
}: {
  onPick: (emoji: string) => void;
}) {
  return (
    <ErrorBoundary small="The emoji could not be loaded. Load the page again to try once more.">
      <Suspense fallback={<p className="bg-raised rounded-lg p-4">Loading…</p>}>
        <EmojiPanel onPick={onPick} />
      </Suspense>
    </ErrorBoundary>
  );
}
