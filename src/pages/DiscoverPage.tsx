import { Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import CreateRoomDialog from '../components/CreateRoomDialog';
import Problem from '../components/Problem';
import RoomTile from '../components/RoomTile';
import Shell, { Page } from '../components/Shell';
import { useChat } from '../lib/chat';
import { keepPlaces, toRoomName } from '../lib/messages';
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
  const [creating, setCreating] = useState(false);
  const query = useDebounced(text.trim());
  const { data, error, current, reload } = useLoad<FoundRoom[]>(
    `/discover?q=${encodeURIComponent(query)}`,
    { events: ['discover'], merge: keepPlaces },
  );
  // So going back to this page, or loading it again, shows the same rooms.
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
          <button className="button" onClick={() => setCreating(true)}>
            <Plus size={18} aria-hidden="true" />
            Create a room
          </button>
        }
      >
        <div className="relative">
          <Search
            size={20}
            aria-hidden="true"
            className="text-soft pointer-events-none absolute top-3.5 left-4"
          />
          <input
            type="search"
            className="field min-h-12 pl-12"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Search public rooms"
            aria-label="Search public rooms"
            maxLength={60}
          />
        </div>
        {error && <Problem text={error} onRetry={reload} />}
        {!data && !error && (
          <p role="status" className="text-soft mt-6">
            Loading rooms…
          </p>
        )}
        {data?.length === 0 && (
          <div className="mt-8">
            <h2 className="text-xl font-bold">
              {query
                ? `No public room matches “${query}”`
                : 'No public rooms yet'}
            </h2>
            <p className="text-soft mt-1">
              {query
                ? 'Try another word, or start this room yourself.'
                : 'Create the first one. Everyone with an account can find it here.'}
            </p>
          </div>
        )}
        <ul
          aria-label="Public rooms"
          aria-busy={!current}
          className={`divide-line mt-4 divide-y transition-opacity ${current ? '' : 'opacity-60'}`}
        >
          {data?.map((room) => (
            <RoomRow
              key={room.name}
              room={room}
              onOpen={() => void join(room)}
            />
          ))}
        </ul>
      </Page>
      {creating && (
        <CreateRoomDialog
          name={data?.length === 0 ? toRoomName(query) : ''}
          onClose={() => setCreating(false)}
        />
      )}
    </Shell>
  );
}

function RoomRow({ room, onOpen }: { room: FoundRoom; onOpen: () => void }) {
  const full = !room.joined && room.memberCount >= room.capacity;
  return (
    <li className="relative flex items-center gap-4 py-4">
      <RoomTile room={room} size={52} />
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-lg leading-snug font-bold">
          #{room.name}
        </h2>
        {room.description && (
          <p dir="auto" className="line-clamp-2 wrap-anywhere">
            {room.description}
          </p>
        )}
        <p className="text-soft mt-0.5 text-sm">
          {room.memberCount} {room.memberCount === 1 ? 'member' : 'members'}
          {room.online > 0 && (
            <span className="text-online font-semibold">
              , {room.online} online
            </span>
          )}
        </p>
      </div>
      <button
        className={
          // Your own rooms open with a click anywhere on the row.
          room.joined ? 'button-quiet whole-row' : 'button'
        }
        onClick={onOpen}
        disabled={full}
        aria-label={`${room.joined ? 'Open' : full ? 'Full:' : 'Join'} #${room.name}`}
      >
        {room.joined ? 'Open' : full ? 'Full' : 'Join'}
      </button>
    </li>
  );
}
