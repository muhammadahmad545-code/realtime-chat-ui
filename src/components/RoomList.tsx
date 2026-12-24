import { BellOff, Lock, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useChat } from '../lib/chat';
import { shortTime } from '../lib/dates';
import type { RoomSummary } from '../lib/types';
import CreateRoomDialog from './CreateRoomDialog';
import Problem from './Problem';
import RoomTile from './RoomTile';

export default function RoomList({ current }: { current?: string }) {
  const { me, rooms, roomsError, loadRooms } = useChat();
  const [text, setText] = useState('');
  const [creating, setCreating] = useState(false);
  const wanted = text.trim().toLowerCase().replace(/^#/, '');
  const found = (rooms ?? []).filter(
    (room) =>
      room.name.includes(wanted) ||
      room.description.toLowerCase().includes(wanted),
  );

  return (
    <section
      aria-label="Your rooms"
      className="bg-side flex h-full min-w-0 flex-col"
    >
      <header className="px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Chats</h1>
          <button
            className="icon-button -mr-2"
            onClick={() => setCreating(true)}
            aria-label="Create a room"
            title="Create a room"
          >
            <Plus size={22} />
          </button>
        </div>
        {(rooms?.length ?? 0) > 0 && (
          <div className="relative mt-2">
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
              placeholder="Search your rooms"
              aria-label="Search your rooms"
              maxLength={60}
              autoComplete="off"
            />
          </div>
        )}
      </header>

      <div className="flex-1 overflow-y-auto px-2 pb-3">
        {roomsError && (
          <div className="px-2">
            <Problem text={roomsError} onRetry={loadRooms} />
          </div>
        )}
        {!rooms && !roomsError && (
          <div role="status" className="space-y-2 px-2">
            <span className="sr-only">Loading rooms…</span>
            {[0, 1, 2, 3].map((n) => (
              <div key={n} className="bg-field h-14 animate-pulse rounded-xl" />
            ))}
          </div>
        )}
        {rooms?.length === 0 && (
          <div className="px-2">
            <p className="text-soft">
              You are not in a room yet. Join one that is open to everyone, or
              start your own.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link to="/discover" className="button">
                Find a room
              </Link>
              <button
                className="button-quiet"
                onClick={() => setCreating(true)}
              >
                Create one
              </button>
            </div>
          </div>
        )}
        {rooms && rooms.length > 0 && found.length === 0 && (
          <p className="text-soft px-2">
            None of your rooms match.{' '}
            <Link to="/discover" className="link">
              Look in all public rooms
            </Link>
          </p>
        )}
        <ul className="space-y-0.5">
          {found.map((room) => (
            <li key={room.name}>
              <RoomLink
                room={room}
                me={me.username}
                open={room.name === current}
              />
            </li>
          ))}
        </ul>
      </div>
      {creating && <CreateRoomDialog onClose={() => setCreating(false)} />}
    </section>
  );
}

function preview({ lastMessage }: RoomSummary, me: string) {
  if (!lastMessage) return 'No messages yet';
  if (lastMessage.deleted) return 'Message deleted';
  const sender = lastMessage.sender === me ? 'You' : lastMessage.name;
  return `${sender}: ${lastMessage.content || 'sent a picture'}`;
}

function RoomLink({
  room,
  me,
  open,
}: {
  room: RoomSummary;
  me: string;
  open: boolean;
}) {
  const { name, lastMessage, unread, mentions, online } = room;
  // A quiet room still counts, but does not shout.
  const loud = room.notify === 'all' || mentions > 0;
  return (
    <NavLink
      to={`/chat/${name}`}
      className={`flex items-center gap-3 rounded-xl px-2 py-2 transition-colors ${
        open ? 'bg-tint' : 'hover:bg-field'
      }`}
    >
      <span className="relative">
        <RoomTile room={room} size={44} />
        {/* More than just yourself. */}
        {online > 1 && (
          <span
            className={`bg-online absolute -right-0.5 -bottom-0.5 box-content size-2.5 rounded-full border-2 ${open ? 'border-tint' : 'border-side'}`}
          />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-1.5">
          <span
            className={`truncate ${unread ? 'font-extrabold' : 'font-semibold'}`}
          >
            #{name}
          </span>
          {room.visibility === 'private' && (
            <Lock
              size={13}
              className="text-soft shrink-0"
              aria-label="Private"
            />
          )}
          {room.notify === 'off' && (
            <BellOff
              size={13}
              className="text-soft shrink-0"
              aria-label="Notifications off"
            />
          )}
          {lastMessage && (
            <span
              className={`ml-auto shrink-0 text-xs ${open ? '' : 'text-soft'}`}
            >
              {shortTime(lastMessage.createdAt)}
            </span>
          )}
        </span>
        <span
          className={`flex items-center gap-2 text-sm ${open ? '' : 'text-soft'}`}
        >
          <span className="truncate">{preview(room, me)}</span>
          {online > 0 && <span className="sr-only">, {online} online</span>}
          {unread > 0 && (
            <span
              className={`ml-auto min-w-5 shrink-0 rounded-full px-1.5 text-center text-xs leading-5 font-bold ${loud ? 'bg-accent text-on-accent' : 'bg-field text-ink'}`}
            >
              {mentions > 0 && <span aria-hidden="true">@ </span>}
              {unread > 99 ? '99+' : unread}
              <span className="sr-only">
                {' '}
                unread{mentions > 0 && ', you are mentioned'}
              </span>
            </span>
          )}
        </span>
      </span>
    </NavLink>
  );
}
