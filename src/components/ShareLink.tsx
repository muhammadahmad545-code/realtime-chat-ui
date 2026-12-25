import { Copy, Share2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useCopy } from '../lib/ui';

/** A link to copy or to send with another app. */
export default function ShareLink({
  id,
  label,
  link,
  title,
  problem,
  children,
}: {
  id: string;
  label: string;
  /** Empty while it loads. */
  link: string;
  /** For the app it is sent with. */
  title: string;
  problem?: string;
  /** More buttons. */
  children?: ReactNode;
}) {
  const copy = useCopy();
  return (
    <>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <div className="flex gap-1">
        <input
          id={id}
          className="field min-w-0 text-sm"
          readOnly
          value={problem || link}
          onFocus={(event) => event.target.select()}
        />
        <button
          className="icon-button"
          onClick={() => void copy(link, 'Link copied')}
          disabled={!link}
          aria-label="Copy link"
          title="Copy link"
        >
          <Copy size={19} />
        </button>
        {'share' in navigator && (
          <button
            className="icon-button"
            // Closing the list of apps without choosing one is not a problem.
            onClick={() =>
              void navigator.share({ title, url: link }).catch(() => {})
            }
            disabled={!link}
            aria-label="Send link"
            title="Send link"
          >
            <Share2 size={19} />
          </button>
        )}
        {children}
      </div>
    </>
  );
}
