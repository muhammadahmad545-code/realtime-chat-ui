import { useEffect, useState } from 'react';
import { useSession } from '../lib/session';
import { requestFile } from '../lib/api';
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
  const token = useSession().session?.token;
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
          You can see this picture only one time. When you close it, it is
          deleted.
        </p>
        <div className="grid min-h-0 flex-1 place-items-center p-2">
          {url ? (
            <img
              src={url}
              onLoad={onLook}
              alt={`Picture from ${name}`}
              className="max-h-full max-w-full rounded-lg object-contain"
              draggable={false}
              onContextMenu={(event) => event.preventDefault()}
            />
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
