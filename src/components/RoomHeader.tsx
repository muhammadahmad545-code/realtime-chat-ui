import {
  ArrowLeft,
  EllipsisVertical,
  Lock,
  Search,
  UsersRound,
} from 'lucide-react';
import type { RefObject } from 'react';
import { Link } from 'react-router-dom';
import { CALL_KINDS } from '../lib/callKinds';
import { lastSeen } from '../lib/dates';
import { isDirect, isOwnNotes, listNames, titleOf } from '../lib/messages';
import type { PanelName, RoomDetails, RoomSummary } from '../lib/types';
import RoomFace from './RoomFace';

/** The first line of a chat: who it is, and the buttons for all of it. */
export default function RoomHeader({
  name,
  room,
  known,
  me,
  panel,
  canCall,
  came,
  onBack,
  onPanel,
  onCall,
  onMenu,
  ref,
}: {
  name: string;
  /** Not there while it is loading. */
  room: RoomDetails | null;
  /** What your list says until then. */
  known?: RoomDetails | RoomSummary;
  me: string;
  panel: PanelName | null;
  canCall: boolean;
  /** From another page of the app, so there is something to go back to. */
  came: boolean;
  onBack: () => void;
  /** Opens this part of the panel, or closes it when it is open. */
  onPanel: (panel: PanelName) => void;
  onCall: (video: boolean) => void;
  /** With the place of the button. */
  onMenu: (at: DOMRect) => void;
  ref: RefObject<HTMLElement | null>;
}) {
  const direct = isDirect(name);
  const title = known ? titleOf(known) : '';
  const online = onlineIn(room);
  return (
    <header
      ref={ref}
      className="border-line bg-raised @container relative z-20 flex items-center gap-1 border-b px-2 pt-[max(0.5rem,var(--safe-top))] pb-2 sm:px-4"
    >
      <Link
        to="/"
        replace
        className="icon-button md:hidden"
        aria-label={came ? 'Back' : 'Your chats'}
        // Really back, so the phone's own back button does not lead in here again.
        onClick={(event) => {
          if (!came) return;
          event.preventDefault();
          onBack();
        }}
      >
        <ArrowLeft size={22} />
      </Link>
      <button
        className="hover:bg-field flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-left"
        onClick={() => onPanel('about')}
        aria-pressed={panel === 'about'}
        aria-label={`${direct ? 'Contact' : 'Group'} info: ${title}`}
      >
        <RoomFace name={name} room={known} size={40} />
        <span className="min-w-0">
          <span className="flex items-center gap-1.5">
            <h2 dir="auto" className="truncate text-lg leading-tight font-bold">
              {title || '\u00a0'}
            </h2>
            {room?.visibility === 'private' && !direct && (
              <Lock size={14} className="text-soft shrink-0" />
            )}
          </span>
          <span className="text-soft block truncate text-sm">
            {room ? aboutChat(room, me) : '\u00a0'}
          </span>
        </span>
      </button>
      {canCall &&
        CALL_KINDS.map(([Icon, text, video]) => (
          <button
            key={text}
            className={`icon-button ${video ? '@max-[20rem]:hidden' : '@max-[16rem]:hidden'}`}
            aria-label={text}
            onClick={() => onCall(video)}
          >
            <Icon size={20} />
          </button>
        ))}
      <button
        // With large text on a small phone the name needs the room. The menu has all of it.
        className="icon-button @max-[28rem]:hidden"
        onClick={() => onPanel('search')}
        aria-pressed={panel === 'search'}
        aria-label="Search messages"
      >
        <Search size={20} />
      </button>
      {!direct && (
        <button
          className="icon-button flex w-auto gap-1.5 px-3 font-semibold tabular-nums @max-[18.9rem]:hidden"
          onClick={() => onPanel('people')}
          aria-pressed={panel === 'people'}
          aria-label={online ? `Members, ${online} online` : 'Members'}
        >
          <UsersRound size={20} />
          {online > 0 && online}
        </button>
      )}
      <button
        className="icon-button"
        onClick={(event) => onMenu(event.currentTarget.getBoundingClientRect())}
        disabled={!room}
        aria-label="Chat menu"
        aria-haspopup="dialog"
      >
        <EllipsisVertical size={21} />
      </button>
    </header>
  );
}

const onlineIn = (room: RoomDetails | null) =>
  room?.members.filter((member) => member.online).length ?? 0;

/** The line under the name of a chat. */
function aboutChat(room: RoomDetails, me: string) {
  const { person, members } = room;
  if (isOwnNotes(room, me)) return 'Only you can see this';
  if (person) {
    // Before the first message, and after blocking, neither of the two can see it.
    const here =
      onlineIn(room) > 1
        ? 'Online'
        : room.lastSeen && !room.blocked && lastSeen(room.lastSeen);
    return [here, person.status].filter(Boolean).join(', ');
  }
  if (members.length === 1) return 'Only you so far';
  // "You, Ann, Bob and 3 others"
  const others = members.filter(({ user }) => user.username !== me);
  return listNames(['You', ...others.map(({ user }) => user.name)]);
}
