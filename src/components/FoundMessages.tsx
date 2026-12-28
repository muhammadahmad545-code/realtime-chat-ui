import { clockTime, dayName } from '../lib/dates';
import { isDirect, preview } from '../lib/messages';
import type { Message, MessageInChat } from '../lib/types';
import { useLoad } from '../lib/useLoad';
import { useSearch } from '../lib/useSearch';
import Problem from './Problem';
import SearchField from './SearchField';
import { Waiting } from './States';

/** One message in a list of them. A click shows it in the chat. */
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

/** What was pinned, for everyone in the chat. */
export function Pins({
  room,
  onJump,
}: {
  room: string;
  onJump: (id: string) => void;
}) {
  const { data, error, reload } = useLoad<Message[]>(`/rooms/${room}/pins`, {
    events: ['message:update', 'messages:gone'],
  });

  if (!data) return <Waiting error={error} onRetry={reload} />;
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

/** Those of your starred messages that are from this chat. */
export function Starred({
  room,
  onJump,
}: {
  room: string;
  onJump: (id: string) => void;
}) {
  const { data, error, reload } = useLoad<MessageInChat[]>('/saved', {
    events: ['saved', 'message:update', 'messages:gone'],
  });
  if (!data) return <Waiting error={error} onRetry={reload} />;
  const here = data.filter((item) => item.room.name === room);
  if (!here.length) {
    return (
      <p className="text-soft">
        Nothing is starred here yet. Open the menu next to a message and choose
        “Star”. Only you can see what you starred.
      </p>
    );
  }
  return (
    <ul aria-label="Starred messages">
      {here.map(({ message }) => (
        <Found key={message._id} message={message} onJump={onJump} />
      ))}
    </ul>
  );
}

export function SearchMessages({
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
  const {
    found: results,
    tooShort,
    error,
    reload,
  } = useSearch<Message>(text, (query) => `/rooms/${room}/search?q=${query}`);
  return (
    <>
      <SearchField
        label={`Search in ${title}`}
        value={text}
        onText={onText}
        autoFocus
      />
      {error && <Problem text={error} onRetry={reload} />}
      <p role="status" className="text-soft mt-3 text-sm">
        {!results
          ? tooShort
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
