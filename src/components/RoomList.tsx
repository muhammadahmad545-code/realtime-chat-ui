import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Bell,
  BellOff,
  CalendarDays,
  EllipsisVertical,
  Heart,
  HeartOff,
  Lock,
  LogOut,
  Mail,
  MailOpen,
  Pin,
  PinOff,
  Search,
  Settings,
  SquarePen,
  Star,
  Trash2,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useChat } from '../lib/chat';
import { shortTime } from '../lib/dates';
import { preview, snippet, titleOf } from '../lib/messages';
import { placeNextTo } from '../lib/placeNextTo';
import type { MessageInChat, RoomSummary } from '../lib/types';
import { useDebounced } from '../lib/useDebounced';
import { useListActions } from '../lib/useListActions';
import { useLoad } from '../lib/useLoad';
import { useLongPress } from '../lib/useLongPress';
import { useMinute } from '../lib/useMinute';
import { useNotify } from '../lib/useNotify';
import { useSignOut } from '../lib/useSignOut';
import Avatar from './Avatar';
import CreateRoomDialog from './CreateRoomDialog';
import Dialog from './Dialog';
import MuteDialog from './MuteDialog';
import NewMessageDialog from './NewMessageDialog';
import Problem from './Problem';
import { useLeaveGroup } from './RoomSettings';
import RoomTile from './RoomTile';

export const SEARCH_ID = 'search-chats';
const KEPT = 'search chats';

type Filter = 'all' | 'unread' | 'favourites' | 'groups';
const isNew = (room: RoomSummary) => room.unread > 0 || room.marked;
const FILTERS: [Filter, string, (room: RoomSummary) => boolean, string][] = [
  ['all', 'All', () => true, ''],
  ['unread', 'Unread', isNew, 'You have read everything.'],
  [
    'favourites',
    'Favourites',
    (room) => room.favourite,
    'No favourites yet. Open the menu of a chat, or its info, and choose “Add to favourites”.',
  ],
  ['groups', 'Groups', (room) => !room.person, 'You are in no group yet.'],
];
interface Kept {
  text: string;
  filter: Filter | 'archived';
  /** Opened from the unread ones: it stays there while you read it. */
  reading: string;
}

export default function RoomList({ current }: { current?: string }) {
  const { me, rooms, offList, roomsError, loadRooms, forms, outbox } =
    useChat();
  const notSent = new Set(outbox.filter((m) => m.error).map((m) => m.room));
  const { state } = useLocation() as { state: { search?: boolean } | null };
  useMinute();
  // Kept while you look at a message that was found, to go on with the next one.
  const [kept, setKeptNow] = useState<Kept>(() => ({
    text: '',
    filter: 'all',
    reading: '',
    ...(forms.get(KEPT) as Kept | undefined),
  }));
  const keep = (next: Partial<Kept>) => {
    forms.set(KEPT, { ...kept, ...next });
    setKeptNow({ ...kept, ...next });
  };
  const { text } = kept;
  const archived = rooms?.filter((room) => room.archived) ?? [];
  const main = rooms?.filter((room) => !room.archived);
  const filter =
    kept.filter === 'archived' && !archived.length ? 'all' : kept.filter;
  const [menu, setMenu] = useState<{
    room: RoomSummary;
    at: DOMRect;
  } | null>(null);
  const hold = useLongPress((room: RoomSummary, at) => setMenu({ room, at }));
  const [muting, setMuting] = useState<RoomSummary | null>(null);
  const [more, setMore] = useState<DOMRect | null>(null);
  const [creating, setCreating] = useState(false);
  const [writing, setWriting] = useState(false);
  const wanted = text.trim().toLowerCase().replace(/^@/, '');
  const [, , belongs, nothing] =
    FILTERS.find(([name]) => name === filter) ?? FILTERS[0]!;
  // A search looks through all of them.
  const all = wanted
    ? [...(rooms ?? []), ...offList]
    : filter === 'archived'
      ? archived
      : (main ?? []);
  const found = all.filter((room) => {
    if (!wanted) {
      const reading =
        filter === 'unread' &&
        room.name === kept.reading &&
        room.name === current;
      return belongs(room) || reading;
    }
    const { title, description, person } = room;
    return (
      person ? [person.name, person.username] : [title, description]
    ).some((words) => (words ?? '').toLowerCase().includes(wanted));
  });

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
              aria-label="New chat"
              title="New chat"
            >
              <SquarePen size={20} />
            </button>
            <button
              className="icon-button"
              onClick={(event) =>
                setMore(event.currentTarget.getBoundingClientRect())
              }
              aria-label="Menu"
              title="Menu"
              aria-haspopup="dialog"
            >
              <EllipsisVertical size={21} />
            </button>
          </div>
        </div>
        {(!!rooms?.length || offList.length > 0) && (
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
              onChange={(event) => keep({ text: event.target.value })}
              placeholder="Search chats and messages"
              aria-label="Search chats and messages"
              maxLength={60}
              autoComplete="off"
            />
          </div>
        )}
        {filter === 'archived' && !wanted && (
          <button
            className="button-plain -ml-2 mt-2"
            onClick={() => keep({ filter: 'all' })}
          >
            <ArrowLeft size={19} aria-hidden="true" /> Archived chats
          </button>
        )}
        {!!rooms?.length && !wanted && filter !== 'archived' && (
          <div
            role="group"
            aria-label="Show"
            className="mt-3 flex flex-wrap gap-1"
          >
            {FILTERS.map(([name, words, belongs]) => {
              const count =
                name === 'unread' ? main!.filter(belongs).length : 0;
              return (
                <button
                  key={name}
                  aria-pressed={filter === name}
                  className={`min-h-9 rounded-full px-2.5 text-[0.82rem] font-semibold transition-colors ${filter === name ? 'bg-brand text-on-brand' : 'bg-field hover:bg-tint'}`}
                  onClick={() => keep({ filter: name, reading: '' })}
                >
                  {words}
                  {count > 0 && <span className="tabular-nums"> {count}</span>}
                </button>
              );
            })}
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
            <span className="sr-only">Loading chats…</span>
            {[0, 1, 2, 3].map((n) => (
              <div key={n} className="bg-field h-14 animate-pulse rounded-xl" />
            ))}
          </div>
        )}
        {rooms?.length === 0 && !wanted && (
          <div className="px-2">
            <p className="text-soft">
              Nothing here yet. Write to someone you know, make a group, or join
              one that is open to everyone.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="button" onClick={() => setWriting(true)}>
                New chat
              </button>
              <button
                className="button-quiet"
                onClick={() => setCreating(true)}
              >
                New group
              </button>
              <Link to="/discover" className="button-quiet">
                Public groups
              </Link>
              <Link to="/settings/invite" className="button-quiet">
                Invite a friend
              </Link>
            </div>
          </div>
        )}
        {rooms && (rooms.length > 0 || wanted) && found.length === 0 && (
          <p className="text-soft px-2">
            {wanted
              ? 'None of your chats match.'
              : nothing || 'All your chats are archived.'}{' '}
            {(wanted || filter === 'groups') && (
              <Link to="/discover" className="link">
                Look in all public groups
              </Link>
            )}
          </p>
        )}
        {archived.length > 0 && filter === 'all' && !wanted && (
          <button
            className="hover:bg-field flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left font-semibold"
            onClick={() => keep({ filter: 'archived' })}
          >
            <span className="grid w-11 place-items-center">
              <Archive size={19} aria-hidden="true" className="text-soft" />
            </span>
            <span className="flex-1">Archived</span>
            <span className="text-soft text-sm tabular-nums">
              {archived.length}
              <span className="sr-only">
                {archived.length === 1 ? ' chat' : ' chats'}
              </span>
            </span>
          </button>
        )}
        <ul className="space-y-0.5">
          {found.map((room) => (
            <li
              key={room.name}
              className="group relative select-none [-webkit-touch-callout:none]"
              {...hold(room)}
            >
              <RoomLink
                room={room}
                me={me.username}
                open={room.name === current}
                notSent={notSent.has(room.name)}
                onOpen={() =>
                  keep({
                    text: '',
                    reading: filter === 'unread' && !wanted ? room.name : '',
                  })
                }
              />
              {/* On a phone, holding a finger on the chat does the same. */}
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
        <ChatMenu
          room={menu.room}
          at={menu.at}
          onClose={() => setMenu(null)}
          onMute={() => setMuting(menu.room)}
        />
      )}
      {muting && <MuteDialog room={muting} onClose={() => setMuting(null)} />}
      {more && (
        <MainMenu
          at={more}
          onClose={() => setMore(null)}
          onNewChat={() => setWriting(true)}
          onNewGroup={() => setCreating(true)}
        />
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
                  <span dir="auto" className="truncate font-semibold">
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

/** The three dots above your chats. */
function MainMenu({
  at,
  onClose,
  onNewChat,
  onNewGroup,
}: {
  at: DOMRect;
  onClose: () => void;
  onNewChat: () => void;
  onNewGroup: () => void;
}) {
  const { rooms } = useChat();
  const navigate = useNavigate();
  const { markRead } = useListActions();
  const signOut = useSignOut();
  const unread = (rooms ?? []).filter((room) => isNew(room) && !room.archived);
  const go = (to: string) => () =>
    navigate(to, { state: { back: 'your chats' } });
  const item = (Icon: LucideIcon, words: string, act: () => unknown) => (
    <button
      className="button-plain w-full"
      onClick={() => {
        onClose();
        act();
      }}
    >
      <Icon size={19} aria-hidden="true" /> {words}
    </button>
  );
  return (
    <Dialog look="menu" title="Menu" style={placeNextTo(at)} onClose={onClose}>
      {item(UsersRound, 'New group', onNewGroup)}
      {item(SquarePen, 'New chat', onNewChat)}
      {item(Star, 'Starred messages', go('/starred'))}
      {item(CalendarDays, 'Events', go('/events'))}
      {unread.length > 0 &&
        item(MailOpen, 'Mark all as read', () => markRead(...unread))}
      {item(Settings, 'Settings', go('/settings'))}
      <hr className="border-line my-1" />
      {item(LogOut, 'Sign out', () => void signOut())}
    </Dialog>
  );
}

function ChatMenu({
  room,
  at,
  onClose,
  onMute,
}: {
  room: RoomSummary;
  at: DOMRect;
  onClose: () => void;
  onMute: () => void;
}) {
  const { favourite, keepOnTop, archive, markRead, markUnread, deleteChat } =
    useListActions();
  const { unmute } = useNotify(room);
  const leave = useLeaveGroup();
  const item = (
    Icon: LucideIcon,
    words: string,
    act: () => unknown,
    red = false,
  ) => (
    <button
      className={`button-plain w-full md:min-h-9 ${red ? 'text-danger' : ''}`}
      onClick={() => {
        onClose();
        act();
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
      {room.favourite
        ? item(HeartOff, 'Remove from favourites', () => favourite(room, false))
        : item(Heart, 'Add to favourites', () => favourite(room, true))}
      {room.notify === 'off'
        ? item(Bell, 'Unmute', unmute)
        : item(BellOff, 'Mute', onMute)}
      {isNew(room)
        ? item(MailOpen, 'Mark as read', () => markRead(room))
        : item(Mail, 'Mark as unread', () => markUnread(room))}
      {room.archived
        ? item(ArchiveRestore, 'Take out of the archive', () =>
            archive(room, false),
          )
        : item(Archive, 'Archive', () => archive(room, true))}
      {item(Trash2, 'Delete chat for me', () => deleteChat(room), true)}
      {!room.person &&
        (room.role === 'owner'
          ? item(UsersRound, 'Delete for everyone', () => leave(room), true)
          : item(LogOut, 'Leave group', () => leave(room), true))}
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
  // A quiet chat still counts, but does not shout.
  const loud = (room.notify === 'all' && !room.archived) || mentions > 0;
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
            dir="auto"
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
          {room.favourite && (
            <Heart
              size={13}
              className="text-soft shrink-0"
              aria-label="Favourite"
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
              aria-label="Muted"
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
