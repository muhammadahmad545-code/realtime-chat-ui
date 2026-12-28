import { useEffect, useId, useState } from 'react';
import { requestFile } from '../lib/api';
import { useSession } from '../lib/session';
import type { Message } from '../lib/types';
import Dialog from './Dialog';

/** Gets the picture from the server, which then deletes it, and shows it until it is closed. */
export default function OnceViewer({
  message,
  onLook,
  onClose,
}: {
  message: Message;
  /** It is on the screen now. */
  onLook: () => void;
  onClose: () => void;
}) {
  const { session } = useSession();
  const token = session?.token;
  const viewer = session?.user.username ?? '';
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [round, setRound] = useState(0);
  const { _id, name } = message;
  useEffect(() => {
    let open = true;
    let made = '';
    requestFile(`/chat/messages/${_id}/open`, { method: 'POST', token })
      .then((blob) => {
        if (open) setUrl((made = URL.createObjectURL(blob)));
      })
      .catch((problem: Error) => open && setError(problem.message));
    return () => {
      open = false;
      URL.revokeObjectURL(made);
    };
  }, [_id, token, round]);
  return (
    <Dialog look="full" title={`Picture from ${name}`} onClose={onClose}>
      <div className="flex h-full flex-col">
        <p className="p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pr-16 text-sm">
          <span className="block truncate font-semibold">{name}</span>
          You can see this picture only one time. Your username is shown on it.
          When you close it, it is deleted.
        </p>
        <div className="grid min-h-0 flex-1 place-items-center p-2 [container-type:size]">
          {url ? (
            <div className="relative overflow-hidden rounded-lg">
              <img
                src={url}
                onLoad={onLook}
                alt={`Picture from ${name}`}
                className="block max-h-[100cqh] max-w-[100cqw]"
                draggable={false}
                onContextMenu={(event) => event.preventDefault()}
              />
              <NameOver name={`@${viewer}`} />
            </div>
          ) : error ? (
            <div role="alert" className="text-center">
              <p className="mb-4">{error}</p>
              <button
                className="min-h-11 rounded-full bg-white/20 px-5 font-semibold hover:bg-white/30"
                onClick={() => {
                  setError('');
                  setRound((n) => n + 1);
                }}
              >
                Try again
              </button>
            </div>
          ) : (
            <p role="status">Loading…</p>
          )}
        </div>
      </div>
    </Dialog>
  );
}

/** The name of whoever looks, all over the picture: a screenshot then shows who took it. */
function NameOver({ name }: { name: string }) {
  const id = `name-${useId().replace(/\W/g, '')}`;
  const width = name.length * 9 + 64;
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full text-sm font-semibold"
    >
      <pattern
        id={id}
        width={width}
        height="92"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(-28)"
      >
        {/* Dark and light, to be seen on every picture. */}
        <text x="1" y="49" className="fill-black/40">
          {name}
        </text>
        <text y="48" className="fill-white/55">
          {name}
        </text>
      </pattern>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
