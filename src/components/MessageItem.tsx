import { Check, CheckCheck } from 'lucide-react';
import { useState } from 'react';
import { imageUrl } from '../lib/api';
import { clockTime } from '../lib/dates';
import { listNames, splitLinks, type MessageRow } from '../lib/messages';
import type { OutgoingMessage } from '../lib/types';
import Avatar from './Avatar';
import Dialog from './Dialog';

const bubble = (mine: boolean) =>
  `max-w-full overflow-hidden rounded-2xl ${
    mine ? 'bg-mine text-on-mine' : 'bg-theirs text-ink'
  }`;

function Text({ children }: { children: string }) {
  return (
    // dir="auto" shows Urdu and Arabic from right to left.
    <p dir="auto" className="px-3.5 py-2 wrap-anywhere whitespace-pre-wrap">
      {splitLinks(children).map((part, i) =>
        part.href ? (
          <a
            key={i}
            href={part.href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="underline underline-offset-2"
          >
            {part.text}
          </a>
        ) : (
          part.text
        ),
      )}
    </p>
  );
}

/** Reserves the right space before the picture loads, so the page does not jump. */
function frame(width = 320, height = 240) {
  const scale = Math.min(1, 320 / width, 360 / height);
  return {
    width: Math.max(80, width * scale),
    aspectRatio: `${width} / ${height}`,
  };
}

export default function MessageItem({
  row,
  mine,
  seen,
  showSeen,
}: {
  row: MessageRow;
  mine: boolean;
  /** People who have read it. Only used for your own messages. */
  seen: string[];
  /** Spell out who has seen it (on your newest message). */
  showSeen: boolean;
}) {
  const { message, first, last } = row;
  const { sender, avatar, content, image } = message;
  const [large, setLarge] = useState(false);
  const seenText = seen.length ? `Seen by ${listNames(seen)}` : 'Sent';

  return (
    <li
      className={`flex gap-2.5 ${first ? 'mt-4' : 'mt-1'} ${mine ? 'justify-end' : ''}`}
    >
      {!mine && (
        <span className="w-9 shrink-0">
          {first && <Avatar user={{ username: sender, avatar }} size={36} />}
        </span>
      )}
      <div
        className={`flex max-w-[min(82%,36rem)] flex-col ${mine ? 'items-end' : 'items-start'}`}
      >
        {first && !mine && (
          <span className="mb-1 text-sm font-semibold">{sender}</span>
        )}
        <div className={bubble(mine)}>
          {image && (
            <button
              className="block max-w-full"
              onClick={() => setLarge(true)}
              aria-label={`Picture from ${mine ? 'you' : sender}. Open`}
            >
              <img
                src={imageUrl(image.id)}
                alt=""
                loading="lazy"
                className="max-w-full object-cover"
                style={frame(image.width, image.height)}
              />
            </button>
          )}
          {content && <Text>{content}</Text>}
        </div>
        {last && (
          <span className="text-soft mt-1 flex items-center gap-1 text-xs">
            <time dateTime={message.createdAt}>
              {clockTime(message.createdAt)}
            </time>
            {mine && (
              <span className="flex items-center gap-1" title={seenText}>
                {seen.length ? (
                  <CheckCheck size={15} aria-hidden="true" />
                ) : (
                  <Check size={15} aria-hidden="true" />
                )}
                <span className={showSeen ? '' : 'sr-only'}>{seenText}</span>
              </span>
            )}
          </span>
        )}
      </div>
      {large && image && (
        <Dialog bare title="Picture" onClose={() => setLarge(false)}>
          <img
            src={imageUrl(image.id)}
            alt={`Picture from ${mine ? 'you' : sender}`}
            className="max-h-[calc(100dvh-2rem)] max-w-full rounded-lg object-contain"
          />
        </Dialog>
      )}
    </li>
  );
}

/** Your message before the server has it. */
export function OutgoingItem({
  item,
  onRetry,
  onDiscard,
}: {
  item: OutgoingMessage;
  onRetry: () => void;
  onDiscard: () => void;
}) {
  const { picture } = item;
  return (
    <li className="mt-1 flex justify-end">
      <div className="flex max-w-[min(82%,36rem)] flex-col items-end">
        <div className={`${bubble(true)} ${item.error ? '' : 'opacity-70'}`}>
          {picture && (
            <img
              src={picture.preview}
              alt="Your picture"
              className="max-w-full object-cover"
              style={frame(picture.width, picture.height)}
            />
          )}
          {item.content && <Text>{item.content}</Text>}
        </div>
        {item.error ? (
          <div role="alert" className="mt-1 text-right text-sm">
            <p className="text-danger">Not sent. {item.error}</p>
            <button className="p-1 font-semibold underline" onClick={onRetry}>
              Try again
            </button>
            <button className="p-1 font-semibold underline" onClick={onDiscard}>
              Delete
            </button>
          </div>
        ) : (
          <span className="text-soft mt-1 text-xs">Sending…</span>
        )}
      </div>
    </li>
  );
}
