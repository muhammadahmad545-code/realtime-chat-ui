import { BellOff, Heart, Lock, Pin } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useChoice } from '../lib/choices';
import { shortTime } from '../lib/dates';
import { loudCount, preview, titleOf } from '../lib/messages';
import type { RoomSummary } from '../lib/types';
import ChatPicture from './ChatPicture';

/** What was said last in a chat. */
function lastLine({ lastMessage, person }: RoomSummary, me: string) {
  if (!lastMessage) return 'No messages yet';
  if (lastMessage.deleted) return 'Message deleted';
  const mine = lastMessage.sender === me;
  // With one other person it is clear who wrote it. A call has its own words.
  if ((person && !mine) || lastMessage.call) return preview(lastMessage, me);
  return `${mine ? 'You' : lastMessage.name}: ${preview(lastMessage)}`;
}

/** One chat in your list. */
export default function RoomLink({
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
  const [previews] = useChoice('previews');
  useChoice('clock');
  // A quiet chat still counts, but does not shout.
  const loud = loudCount(room) > 0;
  return (
    <NavLink
      to={`/chat/${name}`}
      state={{ came: true }}
      onClick={onOpen}
      className={`flex items-center gap-3 tight:py-1 rounded-2xl px-2.5 py-2.5 transition-colors ${
        open ? 'chat-open' : 'hover:bg-field'
      }`}
    >
      <span className="relative">
        <ChatPicture room={room} size={48} status />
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
              aria-label="At the top"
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
              {draft && previews && `: ${draft}`}
            </span>
          ) : (
            previews && <span className="truncate">{lastLine(room, me)}</span>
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
