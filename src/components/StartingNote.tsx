import { useIsStarting } from '../lib/awake';

/** Why nothing happens for a while when nobody was here before you. */
export default function StartingNote() {
  const starting = useIsStarting();
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,var(--safe-top))] z-50 flex justify-center px-3"
    >
      {starting && (
        <p className="bg-raised text-ink border-line shadow-float flex items-center gap-3 rounded-2xl border px-4 py-3 font-medium">
          <span
            aria-hidden="true"
            className="border-brand size-5 shrink-0 animate-spin rounded-full border-2 border-r-transparent"
          />
          The server is starting. This can take about a minute.
        </p>
      )}
    </div>
  );
}
