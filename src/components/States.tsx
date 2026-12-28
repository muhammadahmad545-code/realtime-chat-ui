import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import Problem from './Problem';

/** There is nothing here yet: why, and what can be done about it. */
export function Empty({
  Icon,
  title,
  children,
  action,
}: {
  Icon: LucideIcon;
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="card flex flex-col items-center px-6 py-12 text-center">
      <span
        aria-hidden="true"
        className="bg-tint text-brand mb-4 grid size-16 place-items-center rounded-full"
      >
        <Icon size={28} strokeWidth={1.75} />
      </span>
      <h2 className="text-xl font-bold">{title}</h2>
      <p className="text-soft mt-1.5 max-w-md">{children}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Grey shapes where the rows will be, so nothing jumps when they come. */
export function LoadingRows({
  what = 'Loading…',
  rows = 4,
}: {
  /** Read aloud. */
  what?: string;
  rows?: number;
}) {
  return (
    <div role="status" className="space-y-4 py-2">
      <span className="sr-only">{what}</span>
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} aria-hidden="true" className="flex items-center gap-3">
          <span className="skeleton size-11 shrink-0 rounded-full" />
          <span className="flex-1 space-y-2">
            <span className="skeleton block h-3.5 w-2/5 rounded-full" />
            <span className="skeleton block h-3 w-4/5 rounded-full" />
          </span>
        </div>
      ))}
    </div>
  );
}

/** Instead of a list that is not there yet: it is on its way, or something went wrong. */
export function Waiting({
  error,
  onRetry,
  what,
  rows,
}: {
  error: string;
  onRetry: () => void;
  what?: string;
  rows?: number;
}) {
  return error ? (
    <Problem text={error} onRetry={onRetry} />
  ) : (
    <LoadingRows what={what} rows={rows} />
  );
}

/** Grey boxes in the place of messages. */
export function LoadingMessages() {
  return (
    <div role="status" className="mt-auto space-y-4 pb-2">
      <span className="sr-only">Loading messages…</span>
      {[56, 40, 64, 32].map((width, i) => (
        <div
          key={width}
          className={`skeleton h-11 rounded-2xl ${i % 3 === 2 ? 'ml-auto' : ''}`}
          style={{ width: `${width}%` }}
        />
      ))}
    </div>
  );
}
