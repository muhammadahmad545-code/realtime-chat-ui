import { CalendarDays } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useChat } from '../lib/chat';
import { momentName } from '../lib/dates';
import { isOver, plainText, titleOf } from '../lib/messages';
import type { Message, MessageInChat } from '../lib/types';
import { useLoad } from '../lib/useLoad';
import { useMinute } from '../lib/useMinute';
import { EventTime } from './EventCard';
import Problem from './Problem';

/** Events that are still to come, soonest first: in one chat, or in all of them. */
export function useEvents(room?: string) {
  useMinute();
  const shown = useRef<MessageInChat[] | null>(null);
  const { data, error, reload } = useLoad<MessageInChat[]>(
    room ? `/rooms/${room}/events` : '/events',
    {
      events: [
        'message',
        // In all your chats, also those that are not open.
        'room',
        'message:update',
        'messages:gone',
        'notification',
        'removed',
      ],
      when: (heard) => {
        const { event, lastMessage, _id, ids, type, reason } =
          heard as Partial<Message> & {
            lastMessage?: Message;
            ids?: string[];
            type?: string;
            reason?: string;
          };
        const known = (id?: string) =>
          !!shown.current?.some(({ message }) => message._id === id);
        return (
          !!(event ?? lastMessage?.event) ||
          !!reason ||
          type === 'event' ||
          known(_id) ||
          !!ids?.some(known)
        );
      },
    },
  );
  useEffect(() => {
    shown.current = data;
  }, [data]);
  const coming = data?.filter(
    ({ message }) => message.event && !isOver(message.event),
  );
  return { coming, error, reload };
}

/** From all your chats: above the inbox, or `alone` on a page of its own. */
export default function ComingUp({ alone }: { alone?: boolean }) {
  const { me } = useChat();
  const { coming, error, reload } = useEvents();
  if (!coming?.length) {
    if (!alone) return null;
    if (error) return <Problem text={error} onRetry={reload} />;
    if (!coming) {
      return (
        <p role="status" className="text-soft">
          Loading…
        </p>
      );
    }
    return (
      <div>
        <h2 className="text-xl font-bold">Nothing is planned</h2>
        <p className="text-soft mt-1 max-w-md">
          Make an event for one of your chats. Everyone there can say if they
          come, and is reminded before it starts.
        </p>
      </div>
    );
  }
  return (
    <section aria-label="Coming up" className="mb-8">
      {!alone && <h2 className="mb-1 text-xl font-bold">Coming up</h2>}
      <ul className="divide-line divide-y">
        {coming.map(({ message, room }) => {
          const event = message.event!;
          const answer = event.answers.going.includes(me.username)
            ? 'You are coming'
            : event.answers.maybe.includes(me.username)
              ? 'You may come'
              : event.answers.no.includes(me.username)
                ? 'You cannot come'
                : 'You have not answered yet';
          return (
            <li key={message._id} className="relative py-3">
              <p dir="auto" className="mb-2 font-semibold wrap-anywhere">
                {plainText(message.content)}
              </p>
              <EventTime startsAt={event.startsAt} place={event.place} />
              <p className="text-soft mt-2 text-sm">
                <Link
                  className="text-ink font-semibold after:absolute after:inset-0"
                  to={`/chat/${room.name}`}
                  state={{ came: true, jump: message._id }}
                >
                  {titleOf(room)}
                </Link>
                . {answer}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Under the name of a chat: what comes next there. */
export function NextEvent({
  room,
  onJump,
}: {
  room: string;
  onJump: (id: string) => void;
}) {
  const next = useEvents(room).coming?.[0]?.message;
  if (!next) return null;
  return (
    <button
      className="bg-tint flex w-full items-center gap-2.5 px-5 py-2 text-left text-sm hover:underline"
      onClick={() => onJump(next._id)}
    >
      <CalendarDays size={16} aria-hidden="true" className="shrink-0" />
      <span className="sr-only">Next event: </span>
      <span dir="auto" className="truncate font-semibold">
        {plainText(next.content)}
      </span>
      <span className="shrink-0">{momentName(next.event!.startsAt)}</span>
    </button>
  );
}

/** All of them, in the details of a chat. */
export function EventList({
  room,
  onJump,
}: {
  room: string;
  onJump: (id: string) => void;
}) {
  const { coming, error, reload } = useEvents(room);
  if (error) return <Problem text={error} onRetry={reload} />;
  if (!coming) return <p className="text-soft">Loading…</p>;
  if (!coming.length) {
    return (
      <p className="text-soft">
        Nothing is planned. Press + next to the message box to make an event.
      </p>
    );
  }
  return (
    <ul aria-label="Events" className="divide-line divide-y">
      {coming.map(({ message }) => (
        <li key={message._id} className="relative py-3 first:pt-0">
          <button
            className="whole-row mb-2 text-left font-semibold wrap-anywhere"
            dir="auto"
            onClick={() => onJump(message._id)}
          >
            {plainText(message.content)}
          </button>
          <EventTime
            startsAt={message.event!.startsAt}
            place={message.event!.place}
          />
        </li>
      ))}
    </ul>
  );
}
