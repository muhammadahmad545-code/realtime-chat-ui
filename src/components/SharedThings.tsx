import { useCallback, useEffect, useState } from 'react';
import { imageUrl } from '../lib/api';
import { useChat } from '../lib/chat';
import { clockTime, dayName } from '../lib/dates';
import { isGone, splitLinks, type Gone } from '../lib/messages';
import type { Message } from '../lib/types';
import { useUi } from '../lib/ui';
import { useLoad } from '../lib/useLoad';
import { EventList } from './ComingUp';
import FileCard from './FileCard';
import PictureViewer from './PictureViewer';
import Problem from './Problem';
import VoicePlayer from './VoicePlayer';
import { LoadingRows } from './States';

type Kind = 'pictures' | 'files' | 'links' | 'recordings' | 'events';
interface SharedPage {
  messages: Message[];
  hasMore: boolean;
}
const KINDS: [Kind, string, string][] = [
  ['pictures', 'Media', 'No pictures have been sent here yet.'],
  ['files', 'Docs', 'No documents have been sent here yet.'],
  ['links', 'Links', 'No links have been sent here yet.'],
  ['recordings', 'Voice', 'No voice messages have been sent here yet.'],
  // It has its own list, see below.
  ['events', 'Events', ''],
];

/** Everything that was sent in a chat, without scrolling through it. */
export default function SharedThings({
  room,
  onJump,
}: {
  room: string;
  onJump: (id: string) => void;
}) {
  const [kind, setKind] = useState<Kind>('pictures');
  return (
    <>
      <div className="bg-field mb-4 flex rounded-xl p-1">
        {KINDS.map(([name, text]) => (
          <button
            key={name}
            aria-pressed={kind === name}
            className={`min-h-9 flex-1 rounded-lg px-1 text-sm font-semibold ${kind === name ? 'bg-ground' : 'text-soft'}`}
            onClick={() => setKind(name)}
          >
            {text}
          </button>
        ))}
      </div>
      {kind === 'events' ? (
        <EventList room={room} onJump={onJump} />
      ) : (
        <Things key={kind} kind={kind} room={room} onJump={onJump} />
      )}
    </>
  );
}

function Things({
  kind,
  room,
  onJump,
}: {
  kind: Kind;
  room: string;
  onJump: (id: string) => void;
}) {
  const { call, socket } = useChat();
  const { attempt } = useUi();
  const path = `/rooms/${room}/shared?kind=${kind}`;
  const { data, error, reload } = useLoad<SharedPage>(path, {
    events: ['message', 'message:update', 'messages:gone'],
  });
  /** What was loaded with "Show older". */
  const [older, setOlder] = useState<SharedPage | null>(null);
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState('');
  const stopViewing = useCallback(() => setViewing(''), []);

  // The first page is loaded again by itself; the older ones only lose what is gone.
  useEffect(() => {
    const gone = (event: Gone) =>
      setOlder(
        (old) =>
          old && {
            ...old,
            messages: old.messages.filter(
              (m) => m.room !== event.room || !isGone(event, m._id),
            ),
          },
      );
    const update = (message: Message) => {
      if (message.deleted) {
        gone({ room: message.room, ids: [message._id] });
      }
    };
    socket.on('message:update', update);
    socket.on('messages:gone', gone);
    return () => {
      socket.off('message:update', update);
      socket.off('messages:gone', gone);
    };
  }, [socket]);

  if (error) return <Problem text={error} onRetry={reload} />;
  if (!data) return <LoadingRows />;
  const first = new Set(data.messages.map((m) => m._id));
  const messages = [
    ...data.messages,
    ...(older?.messages.filter((m) => !first.has(m._id)) ?? []),
  ];
  if (!messages.length) {
    return (
      <p className="text-soft">{KINDS.find(([name]) => name === kind)![2]}</p>
    );
  }
  const showOlder = async () => {
    setBusy(true);
    await attempt(async () => {
      const page = await call<SharedPage>(
        `${path}&before=${messages.at(-1)!._id}`,
      );
      setOlder((old) => ({
        messages: [...(old?.messages ?? []), ...page.messages],
        hasMore: page.hasMore,
      }));
    });
    setBusy(false);
  };
  const from = (message: Message) =>
    `${message.name}, ${dayName(message.createdAt)}, ${clockTime(message.createdAt)}`;
  const jumpButton = (message: Message) => (
    <button
      className="text-soft hover:text-ink block min-h-8 max-w-full truncate text-left text-sm hover:underline"
      aria-label={`Show in the chat: ${from(message)}`}
      onClick={() => onJump(message._id)}
    >
      {from(message)}
    </button>
  );

  return (
    <>
      {kind === 'pictures' ? (
        <ul aria-label="Pictures" className="grid grid-cols-3 gap-1.5">
          {messages.map((message) => (
            <li key={message._id}>
              <button
                className="bg-field block aspect-square w-full overflow-hidden rounded-xl"
                aria-label={`Picture from ${from(message)}. Open`}
                onClick={() => setViewing(message._id)}
              >
                <img
                  src={imageUrl(message.image!.id)}
                  alt=""
                  loading="lazy"
                  className="size-full object-cover"
                />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <ul
          aria-label={KINDS.find(([name]) => name === kind)![1]}
          className="divide-line divide-y"
        >
          {messages.map((message) => (
            <li key={message._id} className="py-2.5 first:pt-0">
              {message.file ? (
                <FileCard file={message.file} />
              ) : message.voice ? (
                <VoicePlayer
                  src={imageUrl(message.voice.id)}
                  seconds={message.voice.seconds}
                  label={`voice message from ${message.name}`}
                />
              ) : (
                splitLinks(message.content).map(
                  ({ href }, i) =>
                    href && (
                      <a
                        key={i}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className="link line-clamp-2 py-0.5 wrap-anywhere"
                      >
                        {href.replace(/^https?:\/\/(www\.)?/, '')}
                      </a>
                    ),
                )
              )}
              {jumpButton(message)}
            </li>
          ))}
        </ul>
      )}
      {(older ?? data).hasMore && (
        <button
          className="button-quiet mt-4 w-full"
          disabled={busy}
          onClick={() => void showOlder()}
        >
          {busy ? 'Loading…' : 'Show older'}
        </button>
      )}
      {viewing && (
        <PictureViewer
          pictures={messages}
          id={viewing}
          onLook={setViewing}
          onShow={(id) => {
            stopViewing();
            onJump(id);
          }}
          onClose={stopViewing}
        />
      )}
    </>
  );
}
