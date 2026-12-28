import { Link } from 'react-router-dom';
import { useChat } from '../lib/chat';
import { shortTime } from '../lib/dates';
import { preview, snippet, titleOf } from '../lib/messages';
import type { MessageInChat } from '../lib/types';
import { useSearch } from '../lib/useSearch';
import Problem from './Problem';

/** Messages with this text, from all your chats. */
export default function FoundEverywhere({ text }: { text: string }) {
  const { me } = useChat();
  const { found, query, error, reload } = useSearch<MessageInChat>(
    text,
    (query) => `/search?q=${query}`,
  );
  return (
    <section aria-label="Messages found" className="mt-4">
      <h2 className="px-2 font-bold">Messages</h2>
      {error && (
        <div className="px-2">
          <Problem text={error} onRetry={reload} />
        </div>
      )}
      <p role="status" className="text-soft px-2 text-sm">
        {error
          ? ''
          : !found
            ? 'Searching…'
            : found.length
              ? `${found.length} found, newest first`
              : 'No messages with that text.'}
      </p>
      <ul className="mt-1">
        {found?.map(({ message, room }) => {
          const part = snippet(preview(message), query);
          return (
            <li key={message._id}>
              <Link
                to={`/chat/${room.name}`}
                state={{ came: true, jump: message._id }}
                className="hover:bg-field block rounded-xl px-2 py-2"
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span dir="auto" className="truncate font-semibold">
                    {titleOf(room)}
                  </span>
                  <time
                    className="text-soft shrink-0 text-xs"
                    dateTime={message.createdAt}
                  >
                    {shortTime(message.createdAt)}
                  </time>
                </span>
                <span
                  dir="auto"
                  className="text-soft line-clamp-2 text-sm wrap-anywhere"
                >
                  {message.sender === me.username
                    ? 'You: '
                    : !room.person && `${message.name}: `}
                  {part.before}
                  <mark className="text-ink bg-transparent font-bold">
                    {part.match}
                  </mark>
                  {part.after}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
