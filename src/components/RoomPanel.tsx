import { ArrowLeft, X } from 'lucide-react';
import { useEffect, useState, type RefObject } from 'react';
import { matches, mayInvite, titleOf } from '../lib/messages';
import type { Member, PanelName, RoomDetails } from '../lib/types';
import DirectAbout from './DirectAbout';
import EditGroup from './EditGroup';
import { Pins, SearchMessages, Starred } from './FoundMessages';
import InviteSection from './InviteSection';
import MemberList from './MemberList';
import RoomSettings from './RoomSettings';
import SearchField from './SearchField';
import SharedThings from './SharedThings';

/** Everything starts from the info; the others lead back to it. */
const TITLES: Record<Exclude<PanelName, 'about'>, string> = {
  people: 'Members',
  pins: 'Pinned messages',
  starred: 'Starred messages',
  shared: 'Media, links and documents',
  search: 'Search messages',
  edit: 'Group settings',
};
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
      className="bg-canvas border-line absolute inset-0 z-30 flex flex-col outline-none sm:left-auto sm:w-[352px] sm:border-l sm:shadow-(--shadow-float) xl:static xl:z-auto xl:shrink-0 xl:shadow-none"
    >
      <div className="border-line bg-raised flex items-center gap-0.5 border-b px-2 pt-[max(0.5rem,var(--safe-top))] pb-2 xl:min-h-[4.05rem]">
        {part !== 'about' && (
          <button
            className="icon-button"
            onClick={() => onPanel('about')}
            aria-label={`Back to ${info}`}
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
  const wanted = text.trim().replace(/^@/, '');
  const found = room.members.filter(({ user }) =>
    matches(wanted, user.name, user.username),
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
        <SearchField
          label="Search members"
          className="mb-4"
          value={text}
          onText={setText}
        />
      )}
      {group(
        'Online',
        found.filter((m) => m.online),
      )}
      {group(
        found.some((m) => m.online) ? 'Others' : 'Members',
        found.filter((m) => !m.online),
      )}
      {!found.length && <p className="text-soft">No member with that name.</p>}
    </>
  );
}
