import {
  Archive,
  ArrowLeft,
  BellOff,
  CalendarDays,
  EllipsisVertical,
  Heart,
  Lock,
  LogOut,
  Mail,
  MailOpen,
  Pin,
  Settings,
  SquarePen,
  Star,
  UsersRound,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useChat } from '../lib/chat';
import { shortTime } from '../lib/dates';
import { isNew, plainText, preview, snippet, titleOf } from '../lib/messages';
import type { MessageInChat, RoomSummary } from '../lib/types';
import { useDebounced } from '../lib/useDebounced';
import { useListActions } from '../lib/useListActions';
import { useLoad } from '../lib/useLoad';
import { useLongPress } from '../lib/useLongPress';
import { useMinute } from '../lib/useMinute';
import { useSignOut } from '../lib/useSignOut';
import ChatMenu from './ChatMenu';
import ChatPicture from './ChatPicture';
import Menu, { MenuItem, MenuLine } from './Menu';
import MuteDialog from './MuteDialog';
import Problem from './Problem';
import SearchField from './SearchField';
import { LoadingRows } from './States';
import { useStartChat } from './useStartChat';

export const SEARCH_ID = 'search-chats';
const KEPT = 'search chats';

type Filter = 'all' | 'unread' | 'favourites' | 'groups';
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
  const chat = useChat();
  const { me, rooms, offList, roomsError, loadRooms, forms, outbox } = chat;
  const begun = (room: string) => {
    const text = plainText(chat.drafts.get(room) ?? '').trim();
    return text || chat.withFiles.has(room) ? text : null;
  };
  const { markRead, markUnread } = useListActions();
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
  const start = useStartChat();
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
              onClick={start.newChat}
              aria-label="New chat"
            >
              <SquarePen size={20} />
            </button>
            <button
              className="icon-button"
              onClick={(event) =>
                setMore(event.currentTarget.getBoundingClientRect())
              }
              aria-label="Menu"
              aria-haspopup="dialog"
            >
              <EllipsisVertical size={21} />
            </button>
          </div>
        </div>
        {(!!rooms?.length || offList.length > 0) && (
          <SearchField
            id={SEARCH_ID}
            label="Search chats and messages"
            className="mt-2"
            autoFocus={state?.search}
            aria-keyshortcuts="Control+K Meta+K"
            value={text}
            onText={(text) => keep({ text })}
          />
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
                  className={`chip ${filter === name ? 'chip-on' : ''}`}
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
          <div className="px-2">
            <LoadingRows what="Loading chats…" rows={6} />
          </div>
        )}
        {rooms?.length === 0 && !wanted && (
          <div className="px-2">
            <p className="text-soft">
              Nothing here yet. Write to someone you know, make a group, or join
              one that is open to everyone.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="button" onClick={start.newChat}>
                New chat
              </button>
              <button className="button-quiet" onClick={() => start.newGroup()}>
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
                draft={room.name === current ? null : begun(room.name)}
                onOpen={() =>
                  keep({
                    text: '',
                    reading: filter === 'unread' && !wanted ? room.name : '',
                  })
                }
              />
              {/* On a phone, holding a finger on the chat does the same. */}
              <button
                className={`bg-raised shadow-float absolute top-1/2 right-2 grid size-10 -translate-y-1/2 place-items-center rounded-xl transition-opacity group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:hidden ${menu?.room.name === room.name ? '' : 'opacity-0'}`}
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
          shift={0}
          onClose={() => setMenu(null)}
          onMute={() => setMuting(menu.room)}
        >
          {isNew(menu.room) ? (
            <MenuItem Icon={MailOpen} onClick={() => markRead(menu.room)}>
              Mark as read
            </MenuItem>
          ) : (
            <MenuItem Icon={Mail} onClick={() => markUnread(menu.room)}>
              Mark as unread
            </MenuItem>
          )}
        </ChatMenu>
      )}
      {muting && <MuteDialog room={muting} onClose={() => setMuting(null)} />}
      {more && (
        <MainMenu
          at={more}
          onClose={() => setMore(null)}
          onNewChat={start.newChat}
          onNewGroup={() => start.newGroup()}
        />
      )}
      {start.dialogs}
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
  return (
    <Menu title="Menu" at={at} onClose={onClose}>
      <MenuItem Icon={UsersRound} onClick={onNewGroup}>
        New group
      </MenuItem>
      <MenuItem Icon={SquarePen} onClick={onNewChat}>
        New chat
      </MenuItem>
      <MenuLine />
      <MenuItem Icon={Star} onClick={go('/starred')}>
        Starred messages
      </MenuItem>
      <MenuItem Icon={CalendarDays} onClick={go('/events')}>
        Events
      </MenuItem>
      {unread.length > 0 && (
        <MenuItem Icon={MailOpen} onClick={() => markRead(...unread)}>
          Mark all as read
        </MenuItem>
      )}
      <MenuItem Icon={Settings} onClick={go('/settings')}>
        Settings
      </MenuItem>
      <MenuLine />
      <MenuItem Icon={LogOut} onClick={() => void signOut()}>
        Sign out
      </MenuItem>
    </Menu>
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
  draft,
  onOpen,
}: {
  room: RoomSummary;
  me: string;
  open: boolean;
  /** Something you wrote here is still waiting or was refused. */
  notSent: boolean;
  /** What you began to write here, or null. Empty when there are only files. */
  draft: string | null;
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
      className={`flex items-center gap-3 rounded-2xl px-2.5 py-2.5 transition-colors ${
        open ? 'chat-open' : 'hover:bg-field'
      }`}
    >
      <span className="relative">
        <ChatPicture room={room} size={46} />
        {/* More than just yourself. */}
        {online > 1 && (
          <span
            className={`bg-online absolute -right-0.5 -bottom-0.5 box-content size-2.5 rounded-full border-2 ${open ? 'border-raised' : 'border-side'}`}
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
          ) : draft !== null ? (
            <span className="truncate">
              <span className="text-brand font-semibold">Draft</span>
              {draft && `: ${draft}`}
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
