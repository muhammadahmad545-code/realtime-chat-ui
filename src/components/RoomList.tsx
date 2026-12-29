import {
  Archive,
  ArrowLeft,
  EllipsisVertical,
  Mail,
  MailOpen,
  Pencil,
  Plus,
  SquarePen,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useChat } from '../lib/chat';
import { listNamesOf } from '../lib/chatLists';
import { useChoice } from '../lib/choices';
import { isNew, matches, plainText, titleOf } from '../lib/messages';
import type { RoomSummary } from '../lib/types';
import { useListActions } from '../lib/useListActions';
import { useLongPress } from '../lib/useLongPress';
import { useMinute } from '../lib/useMinute';
import ChatDialogs, { type ChatDialog } from './ChatDialogs';
import ChatMenu from './ChatMenu';
import FoundEverywhere from './FoundEverywhere';
import Invited from './Invited';
import ReportsWaiting from './ReportsWaiting';
import ListDialog from './ListDialog';
import MainMenu from './MainMenu';
import { MenuItem } from './Menu';
import Problem from './Problem';
import RoomLink from './RoomLink';
import SearchField from './SearchField';
import { LoadingRows } from './States';
import StatusStrip from './StatusStrip';
import { useStartChat } from './useStartChat';
import { useStatusViewer } from './useStatusViewer';

export const SEARCH_ID = 'search-chats';
const KEPT = 'chats';

const FILTERS: [
  name: string,
  words: string,
  (room: RoomSummary) => boolean,
  string,
][] = [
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
/** In front of the name of one of your own lists. */
const LIST = 'list:';
interface Kept {
  text: string;
  /** One of these, "archived", or a list of your own. */
  filter: string;
  /** Opened from the unread ones: it stays there while you read it. */
  reading: string;
}

export default function RoomList({ current }: { current?: string }) {
  const chat = useChat();
  const { me, rooms, offList, roomsError, loadRooms, search, outbox } = chat;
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
    ...(search.get(KEPT) as Kept | undefined),
  }));
  const keep = (next: Partial<Kept>) => {
    search.set(KEPT, { ...kept, ...next });
    setKeptNow({ ...kept, ...next });
  };
  const { text } = kept;
  const archived = rooms?.filter((room) => room.archived) ?? [];
  const main = rooms?.filter((room) => !room.archived);
  const filters: typeof FILTERS = [
    ...FILTERS,
    ...listNamesOf(rooms ?? []).map((name): (typeof FILTERS)[number] => [
      LIST + name,
      name,
      (room) => room.lists.includes(name),
      '',
    ]),
  ];
  // The archive may be empty now, or the list gone.
  const filter =
    (kept.filter === 'archived' && archived.length) ||
    filters.some(([name]) => name === kept.filter)
      ? kept.filter
      : 'all';
  const list = filter.startsWith(LIST) ? filter.slice(LIST.length) : '';
  const [menu, setMenu] = useState<{
    room: RoomSummary;
    at: DOMRect;
  } | null>(null);
  const hold = useLongPress((room: RoomSummary, at) => setMenu({ room, at }));
  const [dialog, setDialog] = useState<{
    room: RoomSummary;
    open: ChatDialog;
  } | null>(null);
  /** The list that is being changed. Empty for a new one. */
  const [listing, setListing] = useState<string | null>(null);
  const { show, viewer } = useStatusViewer();
  const [statusStrip] = useChoice('statusStrip');
  const [more, setMore] = useState<DOMRect | null>(null);
  const start = useStartChat();
  const wanted = text.trim().replace(/^@/, '');
  const [, , belongs, nothing] =
    filters.find(([name]) => name === filter) ?? FILTERS[0]!;
  // A search looks through all of them.
  const all = wanted
    ? [...(rooms ?? []), ...offList]
    : filter === 'archived'
      ? archived
      : // Your own lists have all you put on them, archived or not.
        ((list ? rooms : main) ?? []);
  const found = all.filter((room) => {
    if (!wanted) {
      const reading =
        filter === 'unread' &&
        room.name === kept.reading &&
        room.name === current;
      return belongs(room) || reading;
    }
    const { title, description, person } = room;
    return person
      ? matches(wanted, person.name, person.username)
      : matches(wanted, title, description);
  });

  return (
    <section
      aria-label="Your chats"
      className="bg-side flex h-full min-w-0 flex-col"
    >
      <header className="px-4 pt-[max(1rem,var(--safe-top))] pb-3">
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
            // On a phone they lie in one row that a finger can push.
            className="mt-3 flex flex-wrap gap-1 pointer-coarse:-mx-3 pointer-coarse:flex-nowrap pointer-coarse:overflow-x-auto pointer-coarse:px-3 pointer-coarse:[scrollbar-width:none] [&>*]:shrink-0"
          >
            {filters.map(([name, words, belongs]) => {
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
            {filters.length > FILTERS.length && (
              <button
                className="chip grid place-items-center"
                aria-label="New list"
                data-tip="New list"
                onClick={() => setListing('')}
              >
                <Plus size={16} />
              </button>
            )}
            {list && (
              <button
                className="chip grid place-items-center"
                aria-label={`Change the list ${list}`}
                data-tip="Change this list"
                onClick={() => setListing(list)}
              >
                <Pencil size={15} />
              </button>
            )}
          </div>
        )}
      </header>

      <div className="flex-1 overflow-y-auto px-2 pb-3">
        {!wanted && filter === 'all' && (
          <>
            <ReportsWaiting />
            <Invited />
          </>
        )}
        {!!rooms?.length && !wanted && filter === 'all' && statusStrip && (
          <StatusStrip onShow={show} />
        )}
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
        {text.trim().length > 1 && <FoundEverywhere text={text.trim()} />}
      </div>
      {menu && (
        <ChatMenu
          room={menu.room}
          at={menu.at}
          shift={0}
          onClose={() => setMenu(null)}
          onOpen={(open) => setDialog({ room: menu.room, open })}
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
      {dialog && <ChatDialogs {...dialog} onClose={() => setDialog(null)} />}
      {listing !== null && (
        <ListDialog
          list={listing}
          onClose={() => setListing(null)}
          onSaved={(name) => keep({ filter: name ? LIST + name : 'all' })}
        />
      )}
      {viewer}
      {more && (
        <MainMenu
          at={more}
          onClose={() => setMore(null)}
          onNewChat={start.newChat}
          onNewGroup={() => start.newGroup()}
          onNewList={() => setListing('')}
        />
      )}
      {start.dialogs}
    </section>
  );
}
