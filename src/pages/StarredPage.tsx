import { Star, StarOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import Avatar from '../components/Avatar';
import LaterList from '../components/LaterList';
import Problem from '../components/Problem';
import ReminderList from '../components/ReminderList';
import Sticker from '../components/Sticker';
import Shell, { Page } from '../components/Shell';
import { Empty, LoadingRows } from '../components/States';
import { imageUrl } from '../lib/api';
import { useChat } from '../lib/chat';
import { clockTime, dayName } from '../lib/dates';
import { preview, titleOf } from '../lib/messages';
import type { MessageInChat } from '../lib/types';
import { useLoad } from '../lib/useLoad';
import { useStar } from '../lib/useStar';

/** Messages you starred, from all your chats. Only you see this list. */
export default function StarredPage() {
  const { later, reminders } = useChat();
  const star = useStar();
  const { data, error, reload } = useLoad<MessageInChat[]>('/saved', {
    events: ['saved', 'message:update', 'messages:gone', 'removed', 'profile'],
  });

  return (
    <Shell title="Starred messages">
      <Page title="Starred messages">
        <section
          aria-label="Messages to send later"
          className={later.length ? 'mb-8' : ''}
        >
          {later.length > 0 && (
            <h2 className="mb-3 text-xl font-bold">Messages to send later</h2>
          )}
          <LaterList items={later} showRoom />
        </section>
        {reminders.length > 0 && (
          <section aria-label="Your reminders" className="mb-8">
            <h2 className="mb-3 text-xl font-bold">Reminders</h2>
            <ReminderList />
          </section>
        )}
        {later.length + reminders.length > 0 && !!data?.length && (
          <h2 className="mb-3 text-xl font-bold">Starred</h2>
        )}
        {error && <Problem text={error} onRetry={reload} />}
        {!data && !error && <LoadingRows />}
        {data?.length === 0 && (
          <Empty Icon={Star} title="Nothing starred yet">
            Open the menu next to any message and choose “Star”. You find it
            here again, and nobody else can see what you starred.
          </Empty>
        )}
        <ul aria-label="Starred messages" className="card-list">
          {data?.map(({ message, room }) => (
            <li key={message._id} className="relative flex items-start gap-3.5">
              <Avatar
                user={{
                  username: message.sender,
                  name: message.name,
                  avatar: message.avatar,
                }}
                size={44}
              />
              <div className="min-w-0 flex-1">
                <p className="wrap-anywhere">
                  <strong>{message.name}</strong>{' '}
                  {room.person ? 'in your conversation with' : 'in'}{' '}
                  <Link
                    className="font-semibold after:absolute after:inset-0"
                    to={`/chat/${room.name}`}
                    state={{ came: true, jump: message._id }}
                  >
                    {titleOf(room)}
                  </Link>
                </p>
                {message.sticker ? (
                  <Sticker sticker={message.sticker} size={96} />
                ) : (
                  <p dir="auto" className="line-clamp-4 wrap-anywhere">
                    {preview(message)}
                  </p>
                )}
                {message.image && (
                  <img
                    src={imageUrl(message.image.id)}
                    alt=""
                    loading="lazy"
                    className="bg-field mt-2 h-24 rounded-xl"
                  />
                )}
                <time
                  className="text-soft mt-1 block text-sm"
                  dateTime={message.createdAt}
                >
                  {dayName(message.createdAt)}, {clockTime(message.createdAt)}
                </time>
              </div>
              <button
                className="icon-button relative z-10"
                aria-label={`Remove the star from the message of ${message.name}`}
                data-tip="Remove the star"
                onClick={() => void star(message, false)}
              >
                <StarOff size={20} />
              </button>
            </li>
          ))}
        </ul>
      </Page>
    </Shell>
  );
}
