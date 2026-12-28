import { EyeOff, ImageIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Message } from '../lib/types';

/** A picture that the other person can open one time. */
export default function OnceCard({
  once,
  mine,
  looked,
  other = 'The other person',
  onOpen,
}: {
  once: NonNullable<Message['once']>;
  mine: boolean;
  /** It was on this screen. */
  looked: boolean;
  /** The name of the other person. */
  other?: string;
  /** Not for whoever sent it. */
  onOpen: () => void;
}) {
  const { openUntil } = once;
  const [over, setOver] = useState<string | null>(null);
  useEffect(() => {
    if (!openUntil) return;
    const wait = Date.parse(openUntil) - Date.now();
    const timer = setTimeout(() => setOver(openUntil), Math.max(0, wait));
    return () => clearTimeout(timer);
  }, [openUntil]);
  // Opened, but it never arrived: then it can be opened again for a moment.
  const again = !mine && !looked && !!openUntil && over !== openUntil;
  const opened = once.opened && !again;
  const Icon = opened ? EyeOff : ImageIcon;
  const text = (
    <>
      <span className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-dashed border-current">
        <Icon size={20} aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block font-semibold">One-time picture</span>
        <span className="block text-sm">
          {opened
            ? mine
              ? `${other} has seen it. It is deleted now.`
              : 'You have seen it. It is deleted now.'
            : mine
              ? `${other} has not opened it yet`
              : 'Press to open. You can see it only one time.'}
        </span>
      </span>
    </>
  );
  const look = 'flex w-72 max-w-full items-center gap-3 p-3 text-left';
  return opened || mine ? (
    <div className={look}>{text}</div>
  ) : (
    <button className={`${look} hover:bg-current/8`} onClick={onOpen}>
      {text}
    </button>
  );
}
