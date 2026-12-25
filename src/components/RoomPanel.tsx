import { ArrowLeft, Search, X } from 'lucide-react';
import { useEffect, useState, type RefObject } from 'react';
import { clockTime, dayName, untilTime } from '../lib/dates';
import { isDirect, preview, titleOf } from '../lib/messages';
import type { Member, Message, MessageInChat, RoomDetails } from '../lib/types';
import { useDebounced } from '../lib/useDebounced';
import { useLoad } from '../lib/useLoad';
import Avatar from './Avatar';
import DirectAbout from './DirectAbout';
import InviteSection from './InviteSection';
import Problem from './Problem';
import RoomSettings, { EditGroup } from './RoomSettings';
import SharedThings from './SharedThings';

export type PanelName =
  'about' | 'people' | 'pins' | 'starred' | 'shared' | 'search' | 'edit';
/** Everything starts from the info; the others lead back to it. */
const TITLES: Record<Exclude<PanelName, 'about'>, string> = {
  people: 'Members',
  pins: 'Pinned messages',
  starred: 'Starred messages',
  shared: 'Media, links and documents',
  search: 'Search messages',
  edit: 'Group settings',
};
const RANK = { owner: 0, admin: 1, member: 2 };
/** With more people than this there is a box to search them. */
const MANY = 10;

/** Everything around the conversation. A column on wide screens, else on top of it. */
export default function RoomPanel({
  panel,
  room,
  me,
  onPanel,
  onClose,
  onJump,
  onPerson,
  searched,
  onSearch,
  ref,
}: {
  panel: PanelName;
  room: RoomDetails;
  me: string;
  onPanel: (panel: PanelName) => void;
  onClose: () => void;
  onJump: (id: string) => void;
  onPerson: (username: string) => void;
  /** The text in the search box. */
  searched: string;
  onSearch: (text: string) => void;
  ref: RefObject<HTMLElement | null>;
}) {
  const [opener] = useState(() => document.activeElement);
  // Keyboard users go on in the panel, and afterwards where they were.
  useEffect(() => {
    const panel = ref.current!;
    if (!panel.contains(document.activeElement)) panel.focus();
    return () => {
      // Unless they already chose something else.
      if (document.activeElement !== document.body) return;
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, [ref, opener]);

  const info = room.person ? 'contact info' : 'group info';
  // Not any more an admin, or a link to a part this chat does not have.
  const closed =
    (panel === 'edit' && (room.role === 'member' || !!room.person)) ||
    (panel === 'people' && !!room.person);
  const part = closed ? 'about' : panel;

  return (
    <aside
      ref={ref}
      tabIndex={-1}
      aria-label={room.person ? 'Contact info' : 'Group info'}
      className="bg-ground border-line fixed inset-0 z-30 flex flex-col outline-none sm:left-auto sm:w-88 sm:border-l sm:shadow-(--shadow-float) xl:static xl:z-auto xl:shrink-0 xl:shadow-none"
    >
      <div className="border-line flex items-center gap-0.5 border-b px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 xl:min-h-[4.05rem]">
        {part !== 'about' && (
          <button
            className="icon-button"
            onClick={() => onPanel('about')}
            aria-label={`Back to ${info}`}
            title={`Back to ${info}`}
          >
            <ArrowLeft size={20} />
          </button>
        )}
        <h2
          className={`min-w-0 flex-1 truncate text-lg font-bold ${part === 'about' ? 'pl-2' : ''}`}
        >
          {part === 'about'
            ? info[0]!.toUpperCase() + info.slice(1)
            : TITLES[part]}
        </h2>
        <button
          className="icon-button"
          onClick={onClose}
          aria-label="Close info"
        >
          <X size={20} />
        </button>
      </div>
      <div
        // Each part starts at its top.
        key={part}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        {part === 'people' && (
          <People room={room} me={me} onPerson={onPerson} />
        )}
        {part === 'pins' && <Pins room={room.name} onJump={onJump} />}
        {part === 'starred' && <Starred room={room.name} onJump={onJump} />}
        {part === 'shared' && <SharedThings room={room.name} onJump={onJump} />}
        {part === 'search' && (
          <SearchMessages
            room={room.name}
            title={titleOf(room)}
            text={searched}
            onText={onSearch}
            onJump={onJump}
          />
        )}
        {part === 'edit' && <EditGroup room={room} />}
        {part === 'about' &&
          (room.person ? (
            <DirectAbout room={room} person={room.person} onPanel={onPanel} />
          ) : (
            <RoomSettings
              room={room}
              me={me}
              onPanel={onPanel}
              onPerson={onPerson}
              onJump={onJump}
            />
          ))}
      </div>
    </aside>
  );
}

/** In a private group only the owner and admins can. */
export const mayInvite = (room: RoomDetails) =>
  room.role !== 'member' || room.visibility === 'public';

/** Who is in a group, the people who run it first. */
export function MemberList({
  people,
  me,
  most = Infinity,
  onPerson,
}: {
  people: Member[];
  me: string;
  /** Show no more than this many. */
  most?: number;
  onPerson: (username: string) => void;
}) {
  const sorted = people.toSorted(
    (a, b) =>
      RANK[a.role] - RANK[b.role] ||
      a.user.name.localeCompare(b.user.name, undefined, {
        sensitivity: 'base',
      }),
  );
  return (
    <ul>
      {sorted.slice(0, most).map(({ user, role, online, mutedUntil }) => (
        <li key={user.username}>
          <button
            className="hover:bg-field -mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-1.5 text-left"
            onClick={() => onPerson(user.username)}
          >
            <Avatar user={user} size={36} online={online} />
            <span className="min-w-0 flex-1 leading-snug">
              <span className="block truncate font-medium">
                {user.name}
                {user.username === me && (
                  <span className="text-soft font-normal"> (you)</span>
                )}
                {online && <span className="sr-only">, online</span>}
              </span>
              {(mutedUntil || user.status) && (
                <span className="text-soft block truncate text-sm">
                  {mutedUntil
                    ? `Muted until ${untilTime(mutedUntil)}`
                    : user.status}
                </span>
              )}
            </span>
            {role !== 'member' && (
              <span className="text-soft text-sm capitalize">{role}</span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}

function People({
  room,
  me,
  onPerson,
}: {
  room: RoomDetails;
  me: string;
  onPerson: (username: string) => void;
}) {
  const [text, setText] = useState('');
  const wanted = text.trim().toLowerCase().replace(/^@/, '');
  const found = room.members.filter(({ user }) =>
    [user.name, user.username].some((name) =>
      name.toLowerCase().includes(wanted),
    ),
  );
  const group = (title: string, people: Member[]) =>
    people.length > 0 && (
      <section className="mb-5" aria-label={title}>
        <h3 className="mb-1.5 font-bold">
          {title}{' '}
          <span className="text-soft font-sans font-medium tabular-nums">
            {people.length}
          </span>
        </h3>
        <MemberList people={people} me={me} onPerson={onPerson} />
      </section>
    );

  return (
    <>
      {mayInvite(room) && (
        <div className="border-line mb-5 border-b pb-5">
          <InviteSection room={room} />
        </div>
      )}
      {room.members.length > MANY && (
        <input
          className="field mb-4"
          type="search"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Search members"
          aria-label="Search members"
          maxLength={40}
        />
      )}
      {group(
        'Online',
        found.filter((m) => m.online),
      )}
      {group(
        'Not online',
        found.filter((m) => !m.online),
      )}
      {!found.length && <p className="text-soft">No member with that name.</p>}
    </>
  );
}

function Found({
  message,
  onJump,
}: {
  message: Message;
  onJump: (id: string) => void;
}) {
  return (
    <li>
      <button
        className="hover:bg-field -mx-2 block w-[calc(100%+1rem)] rounded-xl px-2 py-2.5 text-left"
        onClick={() => onJump(message._id)}
      >
        <span className="flex items-baseline justify-between gap-2">
          <span className="truncate font-semibold">{message.name}</span>
          <time
            className="text-soft shrink-0 text-xs"
            dateTime={message.createdAt}
          >
            {dayName(message.createdAt)}, {clockTime(message.createdAt)}
          </time>
        </span>
        <span dir="auto" className="line-clamp-3 block wrap-anywhere">
          {preview(message)}
        </span>
      </button>
    </li>
  );
}

function Pins({
  room,
  onJump,
}: {
  room: string;
  onJump: (id: string) => void;
}) {
  const { data, error, reload } = useLoad<Message[]>(`/rooms/${room}/pins`, {
    events: ['message:update', 'messages:gone'],
  });

  if (error) return <Problem text={error} onRetry={reload} />;
  if (!data) return <p className="text-soft">Loading…</p>;
  if (!data.length) {
    return (
      <p className="text-soft">
        Nothing is pinned yet.{' '}
        {isDirect(room)
          ? 'Both of you can pin messages worth finding again.'
          : 'The owner and admins can pin messages worth finding again.'}
      </p>
    );
  }
  return (
    <ul aria-label="Pinned messages">
      {data.map((message) => (
        <Found key={message._id} message={message} onJump={onJump} />
      ))}
    </ul>
  );
}

/** Those of your starred messages that are from this chat. */
function Starred({
  room,
  onJump,
}: {
  room: string;
  onJump: (id: string) => void;
}) {
  const { data, error, reload } = useLoad<MessageInChat[]>('/saved', {
    events: ['saved', 'message:update', 'messages:gone'],
  });
  if (error) return <Problem text={error} onRetry={reload} />;
  if (!data) return <p className="text-soft">Loading…</p>;
  const here = data.filter((item) => item.room.name === room);
  if (!here.length) {
    return (
      <p className="text-soft">
        Nothing is starred here yet. Open the menu next to a message and choose
        “Star”. Only you can see what you starred.
      </p>
    );
  }
  return (
    <ul aria-label="Starred messages">
      {here.map(({ message }) => (
        <Found key={message._id} message={message} onJump={onJump} />
      ))}
    </ul>
  );
}

function SearchMessages({
  room,
  title,
  text,
  onText,
  onJump,
}: {
  room: string;
  title: string;
  text: string;
  onText: (text: string) => void;
  onJump: (id: string) => void;
}) {
  const query = useDebounced(text.trim());
  const { data, error, current, reload } = useLoad<Message[]>(
    query.length > 1
      ? `/rooms/${room}/search?q=${encodeURIComponent(query)}`
      : null,
  );
  // Not those of the word before.
  const typed = text.trim();
  const results = typed.length > 1 && typed === query && current ? data : null;
  return (
    <>
      <div className="relative">
        <Search
          size={18}
          aria-hidden="true"
          className="text-soft pointer-events-none absolute top-3.5 left-3.5"
        />
        <input
          className="field pl-10"
          type="search"
          value={text}
          onChange={(event) => onText(event.target.value)}
          placeholder={`Search in ${title}`}
          aria-label={`Search in ${title}`}
          maxLength={60}
          autoFocus
        />
      </div>
      {error && <Problem text={error} onRetry={reload} />}
      <p role="status" className="text-soft mt-3 text-sm">
        {!results
          ? typed.length < 2
            ? 'Type at least two letters.'
            : error
              ? ''
              : 'Searching…'
          : results.length === 0
            ? 'No messages with that text.'
            : `${results.length} ${results.length === 1 ? 'message' : 'messages'}, newest first`}
      </p>
      <ul className="mt-1" aria-label="Messages found">
        {results?.map((message) => (
          <Found key={message._id} message={message} onJump={onJump} />
        ))}
      </ul>
    </>
  );
}
