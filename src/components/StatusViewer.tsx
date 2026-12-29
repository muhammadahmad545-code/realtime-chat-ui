import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Pause,
  Play,
  SendHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { imageUrl } from '../lib/api';
import { useChat } from '../lib/chat';
import { timeAgo } from '../lib/dates';
import { isBlank } from '../lib/messages';
import {
  beginAt,
  itemAt,
  othersFirst,
  secondsFor,
  usePageVisible,
} from '../lib/statuses';
import type { Status } from '../lib/types';
import { useUi } from '../lib/ui';
import Avatar from './Avatar';
import Dialog from './Dialog';
import MessageText from './MessageText';

/** Holding longer than this only stops the time. */
const HOLD_MS = 350;
const ANSWERS = ['❤️', '😂', '😮', '😢', '👏', '🔥'];
const ROUND =
  'grid size-11 shrink-0 place-items-center rounded-full text-white transition-colors hover:bg-white/15';

/** Goes through the statuses of someone, and then of the next person. */
export default function StatusViewer({
  start,
  onClose,
}: {
  /** Whose are first. */
  start: string;
  onClose: () => void;
}) {
  const { statuses, loadStatuses, rooms, me, call, send, connected } =
    useChat();
  const { confirm, attempt, toast } = useUi();
  // They keep their order while you look, although more and more of them are seen.
  const [people] = useState(() =>
    start === me.username
      ? [start]
      : othersFirst(statuses).map(({ user }) => user.username),
  );
  const [who, setWho] = useState(start);
  const [from, setFrom] = useState(() => {
    const first = statuses.find(({ user }) => user.username === start);
    return first ? beginAt(first) : '';
  });
  const [stopped, setStopped] = useState(false);
  const [held, setHeld] = useState(false);
  const heldAt = useRef(0);
  const [writing, setWriting] = useState(false);
  /** By status, so that an answer never goes to someone else. */
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [listing, setListing] = useState(false);
  /** The id of the last picture that is there. */
  const [loaded, setLoaded] = useState('');
  const visible = usePageVisible();

  const person = statuses.find(({ user }) => user.username === who);
  const item = person && itemAt(person, from);
  const at = person && item ? person.items.indexOf(item) : -1;

  /** One further, or one back. After the last one it closes. */
  const go = (step: 1 | -1) => {
    setListing(false);
    const next = person?.items[at + step];
    if (next) return setFrom(next._id);
    let place = people.indexOf(who) + step;
    // Somebody's may be over by now.
    for (; people[place]; place += step) {
      const other = statuses.find(
        ({ user }) => user.username === people[place],
      );
      if (!other) continue;
      setWho(people[place]!);
      return setFrom(step > 0 ? beginAt(other) : other.items.at(-1)!._id);
    }
    if (step > 0) onClose();
  };

  const id = item?._id ?? '';
  const text = drafts[id] ?? '';
  const setText = (text: string) =>
    setDrafts((all) => ({ ...all, [id]: text }));
  const unseen = !!item && !item.seen && visible;
  useEffect(() => {
    if (!unseen) return;
    call(`/statuses/${id}/seen`, { method: 'POST' }).catch(() => {});
  }, [unseen, id, call]);

  const answer = async (content: string) => {
    if (!item || !person || isBlank(content)) return;
    const { username, name } = person.user;
    const about = { _id: item._id, text: item.text, hasImage: !!item.image };
    await attempt(async () => {
      const room =
        rooms?.find((one) => one.person?.username === username)?.name ??
        (
          await call<{ name: string }>('/direct', {
            method: 'POST',
            body: { username },
          })
        ).name;
      send({ room, content: content.trim(), about });
      setText('');
      toast(
        connected
          ? `Sent to ${name}`
          : `You are offline. Your answer goes to ${name} when you are back online.`,
      );
    });
  };
  const remove = async (status: Status) => {
    setStopped(true);
    const yes = await confirm({
      title: 'Delete this status?',
      text: 'It will be deleted for everyone.',
      action: 'Delete',
      danger: true,
    });
    setStopped(false);
    if (!yes) return;
    await attempt(async () => {
      await call(`/statuses/${status._id}`, { method: 'DELETE' });
      await loadStatuses();
    }, 'Your status is deleted');
  };
  // The last one of yours is deleted, or its day is over.
  const none = !person && start === me.username;
  useEffect(() => {
    if (none) onClose();
  }, [none, onClose]);
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.target instanceof HTMLInputElement) return;
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key] as 1 | -1;
    if (step) go(step);
    if (event.key === ' ' && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      setStopped(!stopped);
    }
  };

  const name = person?.mine ? 'Your status' : (person?.user.name ?? '');
  const waits =
    stopped ||
    held ||
    writing ||
    !!text ||
    listing ||
    !visible ||
    (!!item?.image && loaded !== id);
  return (
    <Dialog
      look="stage"
      title={person?.mine ? name : `Status of ${name}`}
      onClose={onClose}
    >
      <div
        className="mx-auto flex h-full max-w-[30rem] flex-col sm:py-5"
        onKeyDown={onKeyDown}
      >
        {!person || !item ? (
          <div className="m-auto p-6 text-center">
            <p className="text-lg">This status is no longer available.</p>
            <button className="button mt-5" onClick={() => go(1)}>
              Go on
            </button>
          </div>
        ) : (
          <>
            <article
              data-colour={item.colour || undefined}
              className="status-paper relative flex min-h-0 flex-1 flex-col overflow-hidden sm:rounded-3xl"
            >
              {item.image && (
                <img
                  key={id}
                  src={imageUrl(item.image.id)}
                  alt={item.text ? '' : `Picture from ${person.user.name}`}
                  className="absolute inset-0 size-full bg-black object-contain"
                  onLoad={() => setLoaded(item._id)}
                  onError={() => setLoaded(item._id)}
                />
              )}
              <header className="relative z-20 bg-linear-to-b from-black/55 to-transparent px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-6">
                <div className="flex gap-1" aria-hidden="true">
                  {person.items.map((one, i) => (
                    <span
                      key={one._id}
                      className="h-1 flex-1 overflow-hidden rounded-full bg-white/35"
                    >
                      {i <= at && (
                        <span
                          key={i === at ? 'now' : 'past'}
                          className={`block h-full origin-left bg-white ${i === at ? 'status-time' : ''}`}
                          style={{
                            animationDuration: `${secondsFor(item)}s`,
                            animationPlayState: waits ? 'paused' : 'running',
                          }}
                          onAnimationEnd={() => go(1)}
                        />
                      )}
                    </span>
                  ))}
                </div>
                <div className="mt-2.5 flex items-center gap-2.5">
                  <Avatar user={person.user} size={38} />
                  <p className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate font-bold">{name}</span>
                    <span className="block text-sm text-white/85">
                      {timeAgo(item.createdAt)}
                      <span className="sr-only">
                        , {at + 1} of {person.items.length}
                      </span>
                    </span>
                  </p>
                  <button
                    className={ROUND}
                    aria-label={stopped ? 'Go on' : 'Stop here'}
                    data-tip={stopped ? 'Go on' : 'Stop here'}
                    onClick={() => setStopped(!stopped)}
                  >
                    {stopped ? <Play size={20} /> : <Pause size={20} />}
                  </button>
                  <button
                    className={ROUND}
                    aria-label="Close"
                    data-tip="Close"
                    onClick={onClose}
                  >
                    <X size={22} />
                  </button>
                </div>
              </header>
              {/* A press on the left goes back, one on the right goes on. Holding stops the time. */}
              <div className="absolute inset-0 z-10 flex">
                {([-1, 1] as const).map((step) => (
                  <button
                    key={step}
                    className={`group/step flex items-center p-2 outline-none ${step < 0 ? 'w-1/3' : 'flex-1 justify-end'}`}
                    aria-label={step < 0 ? 'Previous status' : 'Next status'}
                    onPointerDown={({ timeStamp }) => {
                      heldAt.current = timeStamp;
                      setHeld(true);
                    }}
                    onPointerUp={() => setHeld(false)}
                    onPointerCancel={() => setHeld(false)}
                    onPointerLeave={() => setHeld(false)}
                    onContextMenu={(event) => event.preventDefault()}
                    onClick={({ timeStamp, detail }) => {
                      const long = timeStamp - heldAt.current > HOLD_MS;
                      // Without a pointer it was the keyboard.
                      if (!detail || !long) go(step);
                    }}
                  >
                    <span className="grid size-10 place-items-center rounded-full bg-black/35 opacity-0 transition-opacity group-hover/step:opacity-100 group-focus-visible/step:opacity-100 group-focus-visible/step:outline-2 pointer-coarse:hidden">
                      {step < 0 ? <ChevronLeft /> : <ChevronRight />}
                    </span>
                  </button>
                ))}
              </div>
              {item.text && (
                <div
                  aria-live="polite"
                  className={`relative z-20 mt-auto ${item.image ? 'bg-black/55 px-5 py-3.5 text-center' : 'pointer-events-none flex max-h-full flex-1 items-center justify-center overflow-y-auto px-8 pb-10 text-center'}`}
                >
                  <p
                    dir="auto"
                    className={`wrap-anywhere whitespace-pre-wrap [&_a]:pointer-events-auto ${item.image ? '' : `font-display font-bold ${item.text.length > 120 ? 'text-xl' : 'text-3xl'}`}`}
                  >
                    <MessageText
                      text={item.text}
                      mentions={[]}
                      me=""
                      onPerson={() => {}}
                    />
                  </p>
                </div>
              )}
              {listing && (
                <Viewers item={item} onClose={() => setListing(false)} />
              )}
            </article>
            {item.seenBy ? (
              <div className="flex justify-between gap-2 px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                <button
                  className="flex min-h-11 items-center gap-2 rounded-xl px-3 font-semibold hover:bg-white/12"
                  aria-expanded={listing}
                  onClick={() => setListing(!listing)}
                >
                  <Eye size={19} aria-hidden="true" />
                  {item.seenBy.length
                    ? `Seen by ${item.seenBy.length}`
                    : 'Nobody has seen it yet'}
                </button>
                <button
                  className={ROUND}
                  aria-label="Delete this status"
                  data-tip="Delete"
                  onClick={() => void remove(item)}
                >
                  <Trash2 size={20} />
                </button>
              </div>
            ) : (
              <form
                className="px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
                onSubmit={(event: FormEvent) => {
                  event.preventDefault();
                  void answer(text);
                }}
              >
                <div className="mb-2 flex justify-center gap-1.5">
                  {ANSWERS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      className="grid size-11 place-items-center rounded-full text-2xl transition hover:scale-115 hover:bg-white/12"
                      aria-label={`Answer with ${emoji}`}
                      onClick={() => void answer(emoji)}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1 rounded-2xl border border-white/30 bg-white/10 pl-4 focus-within:border-white/70">
                  <input
                    dir="auto"
                    className="min-h-12 min-w-0 flex-1 bg-transparent outline-none placeholder:text-white/75"
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    onFocus={() => setWriting(true)}
                    onBlur={() => setWriting(false)}
                    placeholder={`Answer ${name}`}
                    aria-label={`Answer ${name}`}
                    maxLength={2000}
                    autoComplete="off"
                    enterKeyHint="send"
                  />
                  <button
                    className={`${ROUND} disabled:opacity-40`}
                    aria-label="Send"
                    disabled={isBlank(text)}
                  >
                    <SendHorizontal size={20} />
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </Dialog>
  );
}

/** Who has looked at your status. */
function Viewers({ item, onClose }: { item: Status; onClose: () => void }) {
  return (
    <section
      aria-label="Seen by"
      className="bg-raised text-ink absolute inset-x-0 bottom-0 z-30 max-h-[60%] overflow-y-auto rounded-t-3xl p-4"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Seen by</h2>
        <button className="icon-button" aria-label="Close" onClick={onClose}>
          <X size={19} />
        </button>
      </div>
      {!item.seenBy?.length && (
        <p className="text-soft">
          Nobody has seen it yet. People you have a private chat with can see
          it.
        </p>
      )}
      <ul>
        {item.seenBy?.map(({ user, at }) => (
          <li key={user.username} className="flex items-center gap-3 py-2">
            <Avatar user={user} size={38} />
            <span className="min-w-0 flex-1 truncate font-medium">
              {user.name}
            </span>
            <time className="text-soft shrink-0 text-sm" dateTime={at}>
              {timeAgo(at)}
            </time>
          </li>
        ))}
      </ul>
    </section>
  );
}
