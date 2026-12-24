import { useEffect, useState } from 'react';
import { imageUrl } from '../lib/api';
import { useChat } from '../lib/chat';
import { clockTime, dayName } from '../lib/dates';
import { splitLinks } from '../lib/messages';
import type { Message } from '../lib/types';
import { useUi } from '../lib/ui';
import { useLoad } from '../lib/useLoad';
import Dialog from './Dialog';
import Problem from './Problem';
import VoicePlayer from './VoicePlayer';

type Kind = 'pictures' | 'links' | 'recordings';
interface SharedPage {
  messages: Message[];
  hasMore: boolean;
}
const KINDS: [Kind, string, string][] = [
  ['pictures', 'Pictures', 'No pictures have been sent here yet.'],
  ['links', 'Links', 'No links have been sent here yet.'],
  ['recordings', 'Recordings', 'No voice messages have been sent here yet.'],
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
      <Things key={kind} kind={kind} room={room} onJump={onJump} />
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
  const [large, setLarge] = useState<Message | null>(null);

  // The first page is loaded again by itself; the older ones only lose what is gone.
  useEffect(() => {
    const drop = (ids: string[]) =>
      setOlder(
        (old) =>
          old && {
            ...old,
            messages: old.messages.filter((m) => !ids.includes(m._id)),
          },
      );
    const update = (message: Message) => {
      if (message.deleted) drop([message._id]);
    };
    const gone = ({ ids }: { ids: string[] }) => drop(ids);
    socket.on('message:update', update);
    socket.on('messages:gone', gone);
    return () => {
      socket.off('message:update', update);
      socket.off('messages:gone', gone);
    };
  }, [socket]);

  if (error) return <Problem text={error} onRetry={reload} />;
  if (!data) return <p className="text-soft">Loading…</p>;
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
                onClick={() => setLarge(message)}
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
          aria-label={kind === 'links' ? 'Links' : 'Recordings'}
          className="divide-line divide-y"
        >
          {messages.map((message) => (
            <li key={message._id} className="py-2.5 first:pt-0">
              {message.voice ? (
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
      {large && (
        <Dialog look="bare" title="Picture" onClose={() => setLarge(null)}>
          <img
            src={imageUrl(large.image!.id)}
            alt={`Picture from ${large.name}`}
            className="max-h-[calc(100dvh-6rem)] max-w-full rounded-lg object-contain"
          />
          <button
            className="button-quiet mx-auto mt-3 flex"
            onClick={() => {
              setLarge(null);
              onJump(large._id);
            }}
          >
            Show in the chat
          </button>
        </Dialog>
      )}
    </>
  );
}
