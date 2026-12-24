import {
  BellOff,
  EllipsisVertical,
  Lock,
  Mail,
  MailOpen,
  Pin,
  PinOff,
  Plus,
  Search,
  SquarePen,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useChat } from '../lib/chat';
import { shortTime } from '../lib/dates';
import { preview, snippet, titleOf } from '../lib/messages';
import { placeNextTo } from '../lib/placeNextTo';
import type { MessageInChat, RoomSummary } from '../lib/types';
import { useDebounced } from '../lib/useDebounced';
import { useListActions } from '../lib/useListActions';
import { useLoad } from '../lib/useLoad';
import { useMinute } from '../lib/useMinute';
import Avatar from './Avatar';
import CreateRoomDialog from './CreateRoomDialog';
import Dialog from './Dialog';
import NewMessageDialog from './NewMessageDialog';
import Problem from './Problem';
import RoomTile from './RoomTile';

export const SEARCH_ID = 'search-chats';
const KEPT = 'search chats';

export default function RoomList({ current }: { current?: string }) {
  const { me, rooms, roomsError, loadRooms, forms, outbox } = useChat();
  const notSent = new Set(outbox.filter((m) => m.error).map((m) => m.room));
  const { state } = useLocation() as { state: { search?: boolean } | null };
  useMinute();
  // Kept while you look at a message that was found, to go on with the next one.
  const [text, setTextNow] = useState(
    () => (forms.get(KEPT) as { text: string } | undefined)?.text ?? '',
  );
  const setText = (next: string) => {
    forms.set(KEPT, { text: next });
    setTextNow(next);
  };
  const [menu, setMenu] = useState<{
    room: RoomSummary;
    at: DOMRect;
  } | null>(null);
  const [creating, setCreating] = useState(false);
  const [writing, setWriting] = useState(false);
  const wanted = text.trim().toLowerCase().replace(/^[#@]/, '');
  const found = (rooms ?? []).filter(({ name, description, person }) =>
    (person ? [person.name, person.username] : [name, description]).some(
      (words) => (words ?? '').toLowerCase().includes(wanted),
    ),
  );

  return (
    <section
      aria-label="Your chats"
      className="bg-side flex h-full min-w-0 flex-col"
    >
      <header className="px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Chats</h1>
          <div className="-mr-2 flex">
            <button
              className="icon-button"
              onClick={() => setWriting(true)}
              aria-label="New message"
              title="New message"
            >
              <SquarePen size={20} />
            </button>
            <button
              className="icon-button"
              onClick={() => setCreating(true)}
              aria-label="Create a room"
              title="Create a room"
            >
              <Plus size={22} />
            </button>
          </div>
        </div>
        {(rooms?.length ?? 0) > 0 && (
          <div className="relative mt-2">
            <Search
              size={18}
              aria-hidden="true"
              className="text-soft pointer-events-none absolute top-3.5 left-3.5"
            />
            <input
              id={SEARCH_ID}
              type="search"
              className="field pl-10"
              autoFocus={state?.search}
              aria-keyshortcuts="Control+K Meta+K"
              title="Ctrl+K"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Search chats and messages"
              aria-label="Search chats and messages"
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
              Nothing here yet. Join a room that is open to everyone, start your
              own, or write to someone you know.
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
              <button className="button-quiet" onClick={() => setWriting(true)}>
                Message someone
              </button>
            </div>
          </div>
        )}
        {rooms && rooms.length > 0 && found.length === 0 && (
          <p className="text-soft px-2">
            None of your chats match.{' '}
            <Link to="/discover" className="link">
              Look in all public rooms
            </Link>
          </p>
        )}
        <ul className="space-y-0.5">
          {found.map((room) => (
            <li key={room.name} className="group relative">
              <RoomLink
                room={room}
                me={me.username}
                open={room.name === current}
                notSent={notSent.has(room.name)}
                onOpen={() => setText('')}
              />
              {/* On a phone this is in the details of the chat. */}
              <button
                className={`bg-raised shadow-float absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-xl transition-opacity group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:hidden ${menu?.room.name === room.name ? '' : 'opacity-0'}`}
                aria-label={`Actions for ${titleOf(room)}`}
                aria-haspopup="dialog"
                onClick={(event) =>
                  setMenu({
                    room,
                    at: event.currentTarget.getBoundingClientRect(),
                  })
                }
              >
                <EllipsisVertical size={18} />
              </button>
            </li>
          ))}
        </ul>
        {text.trim().length > 1 && <FoundMessages text={text.trim()} />}
      </div>
      {menu && (
        <ChatMenu room={menu.room} at={menu.at} onClose={() => setMenu(null)} />
      )}
      {creating && <CreateRoomDialog onClose={() => setCreating(false)} />}
      {writing && <NewMessageDialog onClose={() => setWriting(false)} />}
    </section>
  );
}

/** Messages with this text, from all your chats. */
function FoundMessages({ text }: { text: string }) {
  const { me } = useChat();
  const query = useDebounced(text);
  const { data, error, current, reload } = useLoad<MessageInChat[]>(
    query.length > 1 ? `/search?q=${encodeURIComponent(query)}` : null,
  );
  const found = text === query && current ? data : null;
  return (
    <section aria-label="Messages found" className="mt-4">
      <h2 className="px-2 font-bold">Messages</h2>
      {error && (
        <div className="px-2">
          <Problem text={error} onRetry={reload} />
        </div>
      )}
      <p role="status" className="text-soft px-2 text-sm">
        {error
          ? ''
          : !found
            ? 'Searching…'
            : found.length
              ? `${found.length} found, newest first`
              : 'No messages with that text.'}
      </p>
      <ul className="mt-1">
        {found?.map(({ message, room }) => {
          const part = snippet(preview(message), query);
          return (
            <li key={message._id}>
              <Link
                to={`/chat/${room.name}`}
                state={{ came: true, jump: message._id }}
                className="hover:bg-field block rounded-xl px-2 py-2"
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-semibold">
                    {titleOf(room)}
                  </span>
                  <time
                    className="text-soft shrink-0 text-xs"
                    dateTime={message.createdAt}
                  >
                    {shortTime(message.createdAt)}
                  </time>
                </span>
                <span
                  dir="auto"
                  className="text-soft line-clamp-2 text-sm wrap-anywhere"
                >
                  {message.sender === me.username
                    ? 'You: '
                    : !room.person && `${message.name}: `}
                  {part.before}
                  <mark className="text-ink bg-transparent font-bold">
                    {part.match}
                  </mark>
                  {part.after}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ChatMenu({
  room,
  at,
  onClose,
}: {
  room: RoomSummary;
  at: DOMRect;
  onClose: () => void;
}) {
  const { keepOnTop, markRead, markUnread } = useListActions();
  const isNew = room.unread > 0 || room.marked;
  const item = (Icon: LucideIcon, words: string, act: () => Promise<void>) => (
    <button
      className="button-plain w-full md:min-h-9"
      onClick={() => {
        onClose();
        void act();
      }}
    >
      <Icon size={18} aria-hidden="true" /> {words}
    </button>
  );
  return (
    <Dialog
      look="menu"
      title={`Actions for ${titleOf(room)}`}
      style={placeNextTo(at, 0)}
      onClose={onClose}
    >
      {room.top
        ? item(PinOff, 'No longer keep at the top', () =>
            keepOnTop(room, false),
          )
        : item(Pin, 'Keep at the top', () => keepOnTop(room, true))}
      {isNew
        ? item(MailOpen, 'Mark as read', () => markRead(room))
        : item(Mail, 'Mark as unread', () => markUnread(room))}
    </Dialog>
  );
}

function lastLine({ lastMessage, person }: RoomSummary, me: string) {
  if (!lastMessage) return 'No messages yet';
  if (lastMessage.deleted) return 'Message deleted';
  const mine = lastMessage.sender === me;
  // With one other person it is clear who wrote it.
  if (person && !mine) return preview(lastMessage);
  return `${mine ? 'You' : lastMessage.name}: ${preview(lastMessage)}`;
}

function RoomLink({
  room,
  me,
  open,
  notSent,
  onOpen,
}: {
  room: RoomSummary;
  me: string;
  open: boolean;
  /** Something you wrote here is still waiting or was refused. */
  notSent: boolean;
  onOpen: () => void;
}) {
  const { name, person, lastMessage, unread, marked, mentions, online } = room;
  // A quiet room still counts, but does not shout.
  const loud = room.notify === 'all' || mentions > 0;
  return (
    <NavLink
      to={`/chat/${name}`}
      state={{ came: true }}
      onClick={onOpen}
      className={`flex items-center gap-3 rounded-xl px-2 py-2 transition-colors ${
        open ? 'bg-tint' : 'hover:bg-field'
      }`}
    >
      <span className="relative">
        {person ? (
          <Avatar user={person} size={44} />
        ) : (
          <RoomTile room={room} size={44} />
        )}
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
            className={`truncate ${unread || marked ? 'font-extrabold' : 'font-semibold'}`}
          >
            {titleOf(room)}
          </span>
          {room.visibility === 'private' && !person && (
            <Lock
              size={13}
              className="text-soft shrink-0"
              aria-label="Private"
            />
          )}
          {room.top && (
            <Pin
              size={13}
              className="text-soft shrink-0"
              aria-label="Kept at the top"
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
          {notSent ? (
            <span className="text-danger truncate font-semibold">
              A message is not sent
            </span>
          ) : (
            <span className="truncate">{lastLine(room, me)}</span>
          )}
          {online > (person ? 1 : 0) && (
            <span className="sr-only">
              , {person ? 'online' : `${online} online`}
            </span>
          )}
          {marked && !unread && (
            <span className="bg-accent mr-1 ml-auto size-3 shrink-0 rounded-full">
              <span className="sr-only">Marked as unread</span>
            </span>
          )}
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
