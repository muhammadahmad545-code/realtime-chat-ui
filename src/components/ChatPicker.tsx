import { Search } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useChat } from '../lib/chat';
import { GONE, mayWrite, titleOf } from '../lib/messages';
import type { RoomSummary } from '../lib/types';
import Avatar from './Avatar';
import RoomTile from './RoomTile';

/** Your chats to choose from, with a search. Not those you cannot write in. */
export default function ChatPicker({
  except,
  children,
}: {
  /** Leave this one out. */
  except?: string;
  /** What stands behind each of them. */
  children: (room: RoomSummary, title: string) => ReactNode;
}) {
  const { rooms } = useChat();
  const [text, setText] = useState('');
  const wanted = text.trim().toLowerCase();
  const others = (rooms ?? []).filter(
    ({ name, person }) => name !== except && person?.username !== GONE,
  );
  const found = others.filter((room) =>
    titleOf(room).toLowerCase().includes(wanted),
  );
  if (!others.length) {
    return (
      <p>
        You have no {except ? 'other chat' : 'chats'} yet. Join a group or write
        to someone first.
      </p>
    );
  }
  return (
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
        {found.map((room) => (
          <li
            key={room.name}
            className="relative flex items-center gap-3 py-1.5"
          >
            {room.person ? (
              <Avatar user={room.person} size={36} />
            ) : (
              <RoomTile room={room} size={36} />
            )}
            <span
              dir="auto"
              className="min-w-0 flex-1 truncate text-left font-medium"
            >
              {titleOf(room)}
            </span>
            {room.mutedUntil || !mayWrite(room) ? (
              <span className="text-soft px-3 text-sm">
                {room.mutedUntil ? 'You are muted' : 'Only admins write'}
              </span>
            ) : (
              children(room, titleOf(room))
            )}
          </li>
        ))}
        {!found.length && (
          <li className="text-soft">None of your chats match.</li>
        )}
      </ul>
    </>
  );
}
