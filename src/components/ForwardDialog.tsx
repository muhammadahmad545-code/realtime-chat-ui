import { Check, Search } from 'lucide-react';
import { useRef, useState } from 'react';
import { useChat } from '../lib/chat';
import { GONE, preview, titleOf } from '../lib/messages';
import type { Message, RoomSummary } from '../lib/types';
import { useUi } from '../lib/ui';
import Avatar from './Avatar';
import Dialog from './Dialog';
import RoomTile from './RoomTile';

/** Sends a copy of a message to other chats, one press for each. */
export default function ForwardDialog({
  message,
  onClose,
}: {
  message: Message;
  onClose: () => void;
}) {
  const { rooms, call } = useChat();
  const { attempt } = useUi();
  const [text, setText] = useState('');
  const [sent, setSent] = useState<Record<string, 'busy' | 'done' | 'failed'>>(
    {},
  );
  /** The same id when trying again, so it never arrives twice. */
  const ids = useRef(new Map<string, string>());
  const wanted = text.trim().toLowerCase();
  const others = (rooms ?? []).filter(
    ({ name, person }) => name !== message.room && person?.username !== GONE,
  );
  const found = others.filter((room) =>
    titleOf(room).toLowerCase().includes(wanted),
  );

  const send = async ({ name }: RoomSummary) => {
    if (!ids.current.has(name)) ids.current.set(name, crypto.randomUUID());
    setSent((old) => ({ ...old, [name]: 'busy' }));
    const done = await attempt(() =>
      call(`/chat/messages/${message._id}/forward`, {
        method: 'POST',
        body: { room: name, clientId: ids.current.get(name) },
      }),
    );
    setSent((old) => ({ ...old, [name]: done ? 'done' : 'failed' }));
  };

  return (
    <Dialog title="Forward to" onClose={onClose}>
      <p
        dir="auto"
        className="border-brand text-soft mb-4 line-clamp-2 border-l-3 pl-3 wrap-anywhere"
      >
        {preview(message)}
      </p>
      {others.length === 0 ? (
        <p>
          This is your only chat. Join a room or write to someone first, then
          you can forward messages there.
        </p>
      ) : (
        <>
          <div className="relative">
            <Search
              size={18}
              aria-hidden="true"
              className="text-soft pointer-events-none absolute top-3.5 left-3.5"
            />
            <input
              type="search"
              className="field pl-10"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Search your chats"
              aria-label="Search your chats"
              maxLength={60}
              autoComplete="off"
            />
          </div>
          <ul
            aria-label="Your chats"
            className="mt-3 h-72 max-h-[45dvh] overflow-y-auto"
          >
            {found.map((room) => {
              const { name, person, mutedUntil } = room;
              const state = sent[name];
              return (
                <li key={name} className="flex items-center gap-3 py-1.5">
                  {person ? (
                    <Avatar user={person} size={36} />
                  ) : (
                    <RoomTile room={room} size={36} />
                  )}
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {titleOf(room)}
                  </span>
                  {state === 'done' ? (
                    <span
                      role="status"
                      className="flex min-h-11 items-center gap-1.5 px-3 text-sm font-semibold"
                    >
                      <Check size={16} aria-hidden="true" /> Sent
                    </span>
                  ) : mutedUntil ? (
                    <span className="text-soft px-3 text-sm">
                      You are muted
                    </span>
                  ) : (
                    <button
                      className="button-quiet px-3 text-sm"
                      aria-label={`Send to ${titleOf(room)}`}
                      disabled={state === 'busy'}
                      onClick={() => void send(room)}
                    >
                      Send
                    </button>
                  )}
                </li>
              );
            })}
            {!found.length && (
              <li className="text-soft">None of your chats match.</li>
            )}
          </ul>
        </>
      )}
    </Dialog>
  );
}
