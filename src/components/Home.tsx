import {
  Compass,
  SquarePen,
  UserPlus,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useChat } from '../lib/chat';
import { greeting } from '../lib/dates';
import { CTRL } from '../lib/keys';
import { isNew } from '../lib/messages';
import { useMinute } from '../lib/useMinute';
import ComingUp from './ComingUp';
import { useStartChat } from './useStartChat';

const CARD =
  'card group hover:border-brand/40 hover:shadow-float flex items-start gap-3.5 p-4 text-left transition duration-200 hover:-translate-y-0.5';

function CardText({
  Icon,
  title,
  text,
}: {
  Icon: LucideIcon;
  title: string;
  text: string;
}) {
  return (
    <>
      <span
        aria-hidden="true"
        className="bg-tint text-brand group-hover:bg-brand group-hover:text-on-brand grid size-11 shrink-0 place-items-center rounded-xl transition-colors"
      >
        <Icon size={21} />
      </span>
      <span className="min-w-0">
        <span className="block font-bold">{title}</span>
        <span className="text-soft block text-sm">{text}</span>
      </span>
    </>
  );
}

/** Next to your chats while none of them is open. A phone shows only the list. */
export default function Home() {
  const { me, rooms } = useChat();
  useMinute();
  const start = useStartChat();
  const waiting = rooms?.filter((room) => isNew(room) && !room.archived).length;
  return (
    <div className="bg-canvas home h-full overflow-y-auto">
      <div className="mx-auto flex min-h-full max-w-2xl flex-col justify-center px-6 py-10 lg:px-10">
        <div className="hero px-7 py-8 sm:px-9 sm:py-10">
          <h2 className="text-4xl font-bold wrap-anywhere lg:text-5xl">
            {greeting()}, {me.name.split(' ')[0]}
          </h2>
          <p className="mt-2.5 text-lg text-white/90">
            {!rooms
              ? '\u00a0'
              : !rooms.length
                ? 'Write to someone by their username, or start a group.'
                : waiting
                  ? `${waiting} ${waiting === 1 ? 'chat has' : 'chats have'} something new for you.`
                  : 'You have read everything.'}
          </p>
        </div>
        <div className="mt-4 mb-9 grid gap-3 lg:grid-cols-2">
          <button className={CARD} onClick={start.newChat}>
            <CardText
              Icon={SquarePen}
              title="Write to someone"
              text="Find them by name or username"
            />
          </button>
          <button className={CARD} onClick={() => start.newGroup()}>
            <CardText
              Icon={UsersRound}
              title="Start a group"
              text="For family, friends or a team"
            />
          </button>
          <Link to="/discover" className={CARD}>
            <CardText
              Icon={Compass}
              title="Find a public group"
              text="Meet people who like the same things"
            />
          </Link>
          <Link
            to="/settings/invite"
            state={{ back: 'your chats' }}
            className={CARD}
          >
            <CardText
              Icon={UserPlus}
              title="Invite a friend"
              text="Send them your link or QR code"
            />
          </Link>
        </div>
        <ComingUp />
        <p className="text-soft text-sm pointer-coarse:hidden">
          <kbd className="key">{CTRL} K</kbd> searches all your chats,{' '}
          <kbd className="key">{CTRL} /</kbd> shows every key.
        </p>
      </div>
      {start.dialogs}
    </div>
  );
}
