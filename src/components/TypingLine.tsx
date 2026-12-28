import { Timer } from 'lucide-react';
import { KEEP_TIMES, listNames } from '../lib/messages';

/** Under the messages: who is writing, or that messages disappear here. */
export default function TypingLine({
  names,
  keepHours,
}: {
  names: string[];
  /** 0 when messages stay. */
  keepHours: number;
}) {
  return (
    <p
      aria-live="polite"
      className="text-soft flex h-6 items-center gap-2 px-4 text-sm not-empty:bg-(--behind-text) sm:px-6"
    >
      {!names.length && !!keepHours && (
        <>
          <Timer size={15} aria-hidden="true" className="shrink-0" />
          <span className="truncate">
            New messages disappear after {KEEP_TIMES[keepHours]}
          </span>
        </>
      )}
      {names.length > 0 && (
        <>
          <span className="flex gap-1" aria-hidden="true">
            {[0, 0.15, 0.3].map((delay) => (
              <span
                key={delay}
                className="typing-dot bg-soft size-1.5 rounded-full"
                style={{ animationDelay: `${delay}s` }}
              />
            ))}
          </span>
          <span className="truncate">
            {listNames(names)} {names.length === 1 ? 'is' : 'are'} typing
          </span>
        </>
      )}
    </p>
  );
}
