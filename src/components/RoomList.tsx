import { LogOut, Moon, Plus, Search, Sun } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useChat } from '../lib/chat';
import { shortTime } from '../lib/dates';
import { toRoomName } from '../lib/messages';
import { useSession } from '../lib/session';
import { useTheme } from '../lib/theme';
import type { RoomSummary } from '../lib/types';
import Avatar from './Avatar';
import ProfileDialog from './ProfileDialog';

export default function RoomList({ current }: { current?: string }) {
  const { me, rooms, roomsError, loadRooms } = useChat();
  const { signOut } = useSession();
  const { dark, toggle } = useTheme();
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const [profile, setProfile] = useState(false);

  const name = toRoomName(text);
  const found = (rooms ?? []).filter((room) => room.name.includes(name));
  const isNew = !!name && !rooms?.some((room) => room.name === name);

  const open = (event: FormEvent) => {
    event.preventDefault();
    if (!name) return;
    setText('');
    navigate(`/chat/${name}`);
  };

  return (
    <nav aria-label="Rooms" className="bg-side flex h-full flex-col">
      <header className="px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3">
        <h1 className="mb-3 flex items-center gap-2.5 text-xl font-extrabold">
          <img src="/icon.svg" alt="" className="size-8" />
          Realtime Chat
        </h1>
        <form onSubmit={open} className="relative">
          <Search
            size={18}
            className="text-soft pointer-events-none absolute top-3.5 left-3.5"
          />
          <input
            className="field bg-raised pl-10"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Find or create a room"
            aria-label="Find or create a room"
            maxLength={60}
            autoComplete="off"
            enterKeyHint="go"
          />
          {isNew && (
            <button className="button mt-2 w-full">
              <Plus size={18} />
              <span className="truncate">Create #{name}</span>
            </button>
          )}
          {text.trim() && !name && (
            <p className="text-soft mt-2 text-sm">
              Use letters from a to z or numbers.
            </p>
          )}
        </form>
      </header>

      <div className="flex-1 overflow-y-auto px-2 pb-2">
        {roomsError && (
          <div role="alert" className="px-2 py-2 text-sm">
            <p className="text-danger">{roomsError}</p>
            <button className="font-semibold underline" onClick={loadRooms}>
              Try again
            </button>
          </div>
        )}
        {rooms?.length === 0 && !name && (
          <p className="text-soft px-2 py-3">
            No rooms yet. Type a name above to create the first one.
          </p>
        )}
        {!rooms && !roomsError && (
          <p className="text-soft px-2 py-3">Loading rooms…</p>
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

      <footer className="border-line flex items-center gap-1 border-t p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <button
          className="button-plain min-w-0 flex-1 px-2"
          onClick={() => setProfile(true)}
          title="Your profile"
        >
          <Avatar user={me} size={34} />
          <span className="truncate">{me.username}</span>
        </button>
        <button
          className="icon-button"
          onClick={toggle}
          aria-label={dark ? 'Use light colours' : 'Use dark colours'}
          title={dark ? 'Use light colours' : 'Use dark colours'}
        >
          {dark ? <Sun size={20} /> : <Moon size={20} />}
        </button>
        <button
          className="icon-button"
          onClick={() => signOut()}
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOut size={20} />
        </button>
      </footer>
      {profile && <ProfileDialog onClose={() => setProfile(false)} />}
    </nav>
  );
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
  const { name, lastMessage, unread, online } = room;
  const sender = lastMessage.sender === me ? 'You' : lastMessage.sender;
  return (
    <NavLink
      to={`/chat/${name}`}
      className={`block rounded-xl px-3 py-2.5 transition-colors ${
        open ? 'bg-tint' : 'hover:bg-field'
      }`}
    >
      <span className="flex items-baseline gap-2">
        <span
          className={`truncate ${unread ? 'font-extrabold' : 'font-semibold'}`}
        >
          #{name}
        </span>
        <span className={`ml-auto shrink-0 text-xs ${open ? '' : 'text-soft'}`}>
          {shortTime(lastMessage.createdAt)}
        </span>
      </span>
      <span
        className={`flex items-center gap-2 text-sm ${open ? '' : 'text-soft'}`}
      >
        <span className="truncate">
          {sender}: {lastMessage.content || 'sent a picture'}
        </span>
        <span className="ml-auto flex shrink-0 items-center gap-2">
          {online > 0 && (
            <span className="flex items-center gap-1 text-xs">
              <span className="bg-online size-2 rounded-full" />
              {online}
              <span className="sr-only"> online</span>
            </span>
          )}
          {unread > 0 && (
            <span className="bg-accent text-on-accent min-w-5 rounded-full px-1.5 text-center text-xs leading-5 font-bold">
              {unread > 99 ? '99+' : unread}
              <span className="sr-only"> unread</span>
            </span>
          )}
        </span>
      </span>
    </NavLink>
  );
}
