import { Search, X } from 'lucide-react';
import { useEffect, useState, type RefObject } from 'react';
import { useChat } from '../lib/chat';
import { clockTime, dayName, timeAgo, untilTime } from '../lib/dates';
import { isDirect, plainText, preview, titleOf } from '../lib/messages';
import type { Member, Message, RoomDetails } from '../lib/types';
import { useUi } from '../lib/ui';
import { useDebounced } from '../lib/useDebounced';
import { useLoad } from '../lib/useLoad';
import Avatar from './Avatar';
import DirectAbout from './DirectAbout';
import InviteSection from './InviteSection';
import Problem from './Problem';
import RoomSettings from './RoomSettings';
import SharedThings from './SharedThings';

export type PanelName = 'people' | 'pins' | 'shared' | 'search' | 'about';
const TABS: [PanelName, string][] = [
  ['people', 'People'],
  ['pins', 'Pinned'],
  ['shared', 'Shared'],
  ['search', 'Search'],
  ['about', 'Room'],
];
const DIRECT_TABS: [PanelName, string][] = [
  ['about', 'About'],
  ['pins', 'Pinned'],
  ['shared', 'Shared'],
  ['search', 'Search'],
];
const RANK = { owner: 0, admin: 1, member: 2 };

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

  return (
    <aside
      ref={ref}
      tabIndex={-1}
      aria-label={room.person ? 'Conversation details' : 'Room details'}
      className="bg-ground border-line fixed inset-0 z-30 flex flex-col outline-none sm:left-auto sm:w-88 sm:border-l sm:shadow-(--shadow-float) xl:static xl:z-auto xl:shrink-0 xl:shadow-none"
    >
      <div className="border-line flex items-center gap-0.5 border-b px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 xl:min-h-[4.05rem]">
        {(room.person ? DIRECT_TABS : TABS).map(([name, text]) => (
          <button
            key={name}
            aria-pressed={panel === name}
            className={`min-h-11 flex-1 rounded-xl px-1 text-sm font-semibold transition-colors max-[23rem]:px-0 max-[23rem]:text-xs ${panel === name ? 'bg-tint' : 'text-soft hover:bg-field'}`}
            onClick={() => onPanel(name)}
          >
            {text}
          </button>
        ))}
        <button
          className="icon-button"
          onClick={onClose}
          aria-label="Close details"
        >
          <X size={20} />
        </button>
      </div>
      <div
        // Each part starts at its top.
        key={panel}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        {panel === 'people' && (
          <People room={room} me={me} onPerson={onPerson} />
        )}
        {panel === 'pins' && <Pins room={room.name} onJump={onJump} />}
        {panel === 'shared' && (
          <SharedThings room={room.name} onJump={onJump} />
        )}
        {panel === 'search' && (
          <SearchMessages
            room={room.name}
            title={titleOf(room)}
            text={searched}
            onText={onSearch}
            onJump={onJump}
          />
        )}
        {panel === 'about' &&
          (room.person ? (
            <DirectAbout room={room} person={room.person} />
          ) : (
            <RoomSettings room={room} onJump={onJump} />
          ))}
      </div>
    </aside>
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
  const sorted = room.members.toSorted(
    (a, b) =>
      RANK[a.role] - RANK[b.role] ||
      a.user.name.localeCompare(b.user.name, undefined, {
        sensitivity: 'base',
      }),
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
        <ul>
          {people.map(({ user, role, online, mutedUntil }) => (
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
      </section>
    );

  const mayInvite = room.role !== 'member' || room.visibility === 'public';
  return (
    <>
      {mayInvite && (
        <div className="border-line mb-5 border-b pb-5">
          <InviteSection room={room} />
        </div>
      )}
      {group(
        'Online',
        sorted.filter((m) => m.online),
      )}
      {group(
        'Not online',
        sorted.filter((m) => !m.online),
      )}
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

export interface Report {
  _id: string;
  messageId: string;
  from: string;
  author: string;
  text: string;
  reason: string;
  createdAt: string;
}

/** What members reported, for the people who run the room. */
export function Reports({
  room,
  onJump,
}: {
  room: string;
  onJump: (id: string) => void;
}) {
  const { call } = useChat();
  const { attempt } = useUi();
  const { data, error, reload } = useLoad<Report[]>(`/rooms/${room}/reports`, {
    events: ['reports'],
  });

  if (error) return <Problem text={error} onRetry={reload} />;
  // Most rooms never have one.
  if (!data?.length) return null;
  return (
    <section aria-label="Reports">
      <h3 className="mb-2 text-lg font-bold">
        {data.length === 1 ? 'One report' : `${data.length} reports`} to look at
      </h3>
      <ul className="space-y-3">
        {data.map((report) => (
          <li key={report._id} className="border-line rounded-xl border p-3">
            <p className="text-soft text-sm">
              @{report.from} about @{report.author},{' '}
              {timeAgo(report.createdAt).toLowerCase()}
            </p>
            <p dir="auto" className="mt-1 line-clamp-4 wrap-anywhere">
              {plainText(report.text)}
            </p>
            {report.reason && (
              <p className="mt-1 text-sm wrap-anywhere">
                <span className="font-semibold">Reason:</span> {report.reason}
              </p>
            )}
            <div className="mt-2 flex gap-2">
              <button
                className="button-quiet px-3 text-sm"
                onClick={() => onJump(report.messageId)}
              >
                Show message
              </button>
              <button
                className="button-quiet px-3 text-sm"
                onClick={async () => {
                  const done = await attempt(
                    () =>
                      call(`/rooms/${room}/reports/${report._id}`, {
                        method: 'DELETE',
                      }),
                    'Report closed',
                  );
                  if (done) reload();
                }}
              >
                Close report
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
