import { Compass, Flag, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import RoomTile from '../components/RoomTile';
import SearchField from '../components/SearchField';
import Shell, { Page } from '../components/Shell';
import { Empty, Waiting } from '../components/States';
import { useReport } from '../components/useReport';
import { useStartChat } from '../components/useStartChat';
import { useChat } from '../lib/chat';
import { keepPlaces, MAX_TITLE, membersText, titleOf } from '../lib/messages';
import { stillAt } from '../lib/stillAt';
import type { FoundRoom } from '../lib/types';
import { useUi } from '../lib/ui';
import { useDebounced } from '../lib/useDebounced';
import { useLoad } from '../lib/useLoad';

export default function DiscoverPage() {
  const { call, socket, connection } = useChat();
  const { attempt } = useUi();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  const inAddress = params.get('q') ?? '';
  const [text, setText] = useState(inAddress);
  const start = useStartChat();
  const report = useReport();
  const query = useDebounced(text.trim());
  const { data, error, current, reload } = useLoad<FoundRoom[]>(
    `/discover?q=${encodeURIComponent(query)}`,
    { events: ['discover'], merge: keepPlaces },
  );
  // So going back to this page, or loading it again, shows the same groups.
  useEffect(() => {
    if (query === inAddress || !stillAt('/discover')) return;
    setParams(query ? { q: query } : {}, { replace: true, state });
  }, [query, inAddress, setParams, state]);
  // The server tells only the people who are looking at this page.
  useEffect(() => {
    if (!connection) return;
    socket.emit('browse', { on: true });
    return () => {
      if (socket.connected) socket.emit('browse', { on: false });
    };
  }, [socket, connection]);

  const join = async (room: FoundRoom) => {
    const joined =
      room.joined ||
      (await attempt(() =>
        call(`/rooms/${room.name}/join`, { method: 'POST' }),
      ));
    if (joined) navigate(`/chat/${room.name}`, { state: { came: true } });
    else reload();
  };

  return (
    <Shell title="Discover">
      <Page
        title="Discover"
        action={
          <button
            className="button"
            onClick={() =>
              start.newGroup({
                // What nobody has made yet.
                title: data?.length === 0 ? query.slice(0, MAX_TITLE) : '',
                visibility: 'public',
              })
            }
          >
            <Plus size={18} aria-hidden="true" />
            New group
          </button>
        }
      >
        <SearchField
          label="Search public groups"
          className="mb-5"
          value={text}
          onText={setText}
        />
        {!data && (
          <Waiting error={error} onRetry={reload} what="Loading groups…" />
        )}
        {data?.length === 0 && (
          <Empty
            Icon={Compass}
            title={
              query
                ? `No public group matches “${query}”`
                : 'No public groups yet'
            }
          >
            {query
              ? 'Try another word, or start this group yourself.'
              : 'Create the first one. Everyone with an account can find it here.'}
          </Empty>
        )}
        <ul
          aria-label="Public groups"
          aria-busy={!current}
          className={`grid grid-cols-1 gap-3 transition-opacity sm:grid-cols-2 ${current ? '' : 'opacity-60'}`}
        >
          {data?.map((room) => (
            <RoomRow
              key={room.name}
              room={room}
              onOpen={() => void join(room)}
              reportText={report.possible ? report.textFor : undefined}
              onReport={report.start}
            />
          ))}
        </ul>
      </Page>
      {start.dialogs}
      {report.dialog}
    </Shell>
  );
}

function RoomRow({
  room,
  onOpen,
  reportText,
  onReport,
}: {
  room: FoundRoom;
  onOpen: () => void;
  /** Not there when nobody would read a report. */
  reportText?: (title: string) => string;
  onReport: ReturnType<typeof useReport>['start'];
}) {
  const title = titleOf({ ...room, person: null });
  const full = !room.joined && room.memberCount >= room.capacity;
  return (
    <li className="card hover:border-brand/40 relative flex flex-wrap items-center gap-x-3.5 gap-y-3 p-4 transition-colors">
      <RoomTile room={room} size={52} />
      <div className="min-w-0 flex-1 self-start">
        <h2 dir="auto" className="truncate text-lg leading-snug font-bold">
          {title}
        </h2>
        {room.description && (
          <p dir="auto" className="line-clamp-2 text-sm wrap-anywhere">
            {room.description}
          </p>
        )}
      </div>
      <div className="flex w-full items-center justify-between gap-3 self-end">
        <p className="text-soft text-sm">
          {membersText(room.memberCount)}
          {room.online > 0 && (
            <span className="text-online font-semibold">
              , {room.online} online
            </span>
          )}
        </p>
        {/* In your own groups this is in the group info. */}
        {reportText && !room.joined && (
          <button
            className="icon-button ml-auto"
            aria-label={reportText(title)}
            onClick={() =>
              onReport({ kind: 'group', id: room.name, name: title })
            }
          >
            <Flag size={17} aria-hidden="true" />
          </button>
        )}
        <button
          className={
            // Your own groups open with a click anywhere on the card.
            room.joined ? 'button-quiet whole-row' : 'button'
          }
          onClick={onOpen}
          disabled={full}
          aria-label={`${room.joined ? 'Open' : full ? 'Full:' : 'Join'} ${title}`}
        >
          {room.joined ? 'Open' : full ? 'Full' : 'Join'}
        </button>
      </div>
    </li>
  );
}
