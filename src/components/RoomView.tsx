import {
  ArrowDown,
  ArrowLeft,
  Info,
  Lock,
  Pin,
  Search,
  Users,
  type LucideIcon,
} from 'lucide-react';
import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useChat } from '../lib/chat';
import { clockTime, dayName } from '../lib/dates';
import { listNames, seenBy, toRows } from '../lib/messages';
import type { Message } from '../lib/types';
import { useUi } from '../lib/ui';
import { useRoom, type Problem } from '../lib/useRoom';
import Composer from './Composer';
import CreateRoomDialog from './CreateRoomDialog';
import MessageItem, { OutgoingItem } from './MessageItem';
import type { MessageActions } from './MessageMenu';
import ProfileCard from './ProfileCard';
import ReportDialog from './ReportDialog';
import RoomPanel, { type PanelName } from './RoomPanel';
import RoomTile from './RoomTile';

const NEAR_BOTTOM_PX = 80;
const FOUND_MS = 2000;

const toQuote = (message: Message) => ({
  _id: message._id,
  sender: message.sender,
  name: message.name,
  content: message.content,
  hasImage: !!message.image,
  deleted: false,
});

export default function RoomView({ name }: { name: string }) {
  const chat = useChat();
  const { me, connected, socket, call, outbox, setReading } = chat;
  const { confirm, attempt } = useUi();
  const navigate = useNavigate();
  const stick = useRef(true);
  const r = useRoom(name, stick);
  const { room, messages, hasNewer, markSeen, loadOlder, loadNewer } = r;

  const [panel, setPanel] = useState<PanelName | null>(() =>
    matchMedia('(min-width: 80rem)').matches ? 'people' : null,
  );
  const [atBottom, setAtBottom] = useState(true);
  /** The newest message when you scrolled away from the bottom. */
  const [leftAt, setLeftAt] = useState('');
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editing, setEditing] = useState<Message | null>(null);
  const [reporting, setReporting] = useState<Message | null>(null);
  const [person, setPerson] = useState<string | null>(null);
  const [target, setTarget] = useState('');
  const [found, setFound] = useState('');
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);

  const quote = useMemo(() => replyTo && toQuote(replyTo), [replyTo]);
  const role = room?.role ?? 'member';
  const muted = !!room?.mutedUntil;
  const rows = useMemo(() => toRows(messages), [messages]);
  const saved = useMemo(
    () => new Set(messages.map((m) => m.clientId).filter(Boolean)),
    [messages],
  );
  const waiting = outbox.filter(
    (item) => item.room === name && !saved.has(item.clientId),
  );
  const myLast = messages.findLast((m) => m.sender === me.username);
  const missed = atBottom
    ? 0
    : messages.filter((m) => m._id > leftAt && m.sender !== me.username).length;
  /** The first message you had not read when you came in. */
  const firstNew =
    r.readBefore &&
    messages.find((m) => m._id > r.readBefore! && m.sender !== me.username)
      ?._id;

  useEffect(() => {
    const leave = (event: { room: string }) => {
      if (event.room === name) navigate('/', { replace: true });
    };
    socket.on('removed', leave);
    return () => void socket.off('removed', leave);
  }, [socket, name, navigate]);

  const toBottom = useCallback((smooth = false) => {
    const box = scroller.current;
    box?.scrollTo({
      top: box.scrollHeight,
      behavior: smooth ? 'smooth' : 'instant',
    });
  }, []);

  // Stay at the bottom while pictures load, the keyboard opens or the box grows.
  useEffect(() => {
    const observer = new ResizeObserver(() => stick.current && toBottom());
    observer.observe(content.current!);
    observer.observe(scroller.current!);
    return () => observer.disconnect();
  }, [toBottom]);

  // When older messages are added above, keep looking at the same message.
  const before = useRef({ firstId: '', height: 0 });
  /** On the way back from old messages to the newest. */
  const goingDown = useRef(false);
  useLayoutEffect(() => {
    const box = scroller.current!;
    const firstId = messages[0]?._id ?? '';
    const old = before.current;
    if (!stick.current && old.firstId && firstId < old.firstId) {
      box.scrollTop += box.scrollHeight - old.height;
    }
    if (goingDown.current && !hasNewer) {
      goingDown.current = false;
      stick.current = true;
    }
    if (stick.current) toBottom();
    before.current = { firstId, height: box.scrollHeight };
  }, [messages, hasNewer, toBottom]);

  // Show the message that was jumped to, before the page is drawn anywhere else.
  useLayoutEffect(() => {
    if (!target) return;
    const element = document.getElementById(`message-${target}`);
    if (!element) return;
    element.scrollIntoView({ block: 'center' });
    const frame = requestAnimationFrame(() => {
      setTarget('');
      setFound(target);
    });
    return () => cancelAnimationFrame(frame);
  }, [target, messages]);
  useEffect(() => {
    if (!found) return;
    const timer = setTimeout(() => setFound(''), FOUND_MS);
    return () => clearTimeout(timer);
  }, [found]);

  const onScroll = () => {
    const box = scroller.current!;
    const near =
      box.scrollHeight - box.scrollTop - box.clientHeight < NEAR_BOTTOM_PX;
    stick.current = near && !hasNewer;
    if (near !== atBottom) {
      setAtBottom(near);
      if (!near) setLeftAt(messages.at(-1)?._id ?? '');
    }
    before.current.height = box.scrollHeight;
    // Still on the way to a message: this is not someone scrolling.
    if (target || goingDown.current) return;
    if (box.scrollTop < 120) void loadOlder();
    if (near && hasNewer) void loadNewer();
  };

  // "Seen" only counts when the messages are really on screen.
  useEffect(() => {
    const check = () => {
      const looking =
        atBottom &&
        !hasNewer &&
        document.visibilityState === 'visible' &&
        document.hasFocus();
      setReading(looking ? name : null);
      if (looking) markSeen();
    };
    check();
    const events = ['focus', 'blur'] as const;
    events.forEach((event) => window.addEventListener(event, check));
    document.addEventListener('visibilitychange', check);
    return () => {
      events.forEach((event) => window.removeEventListener(event, check));
      document.removeEventListener('visibilitychange', check);
    };
  }, [atBottom, hasNewer, markSeen, name, setReading]);
  useEffect(() => () => setReading(null), [setReading]);

  const goToNewest = async () => {
    if (hasNewer) {
      goingDown.current = true;
      if (!(await r.loadNewest())) {
        goingDown.current = false;
        return;
      }
    } else {
      stick.current = true;
      toBottom(true);
    }
    setAtBottom(true);
  };

  const jump = async (id: string) => {
    stick.current = false;
    goingDown.current = false;
    setTarget(id);
    if (messages.some((m) => m._id === id)) return;
    if (!(await r.loadAround(id))) setTarget('');
  };

  // The rows keep the same functions, so typing or a new message does not redraw them all.
  const latest = {
    reply: (message: Message) => {
      setEditing(null);
      setReplyTo(message);
    },
    edit: (message: Message) => {
      setReplyTo(null);
      setEditing(message);
    },
    remove: async (message: Message) => {
      const yes = await confirm({
        title: 'Delete this message?',
        text: 'It disappears for everyone in the room. This cannot be undone.',
        action: 'Delete',
        danger: true,
      });
      if (!yes) return;
      await attempt(() =>
        call(`/chat/messages/${message._id}`, { method: 'DELETE' }),
      );
    },
    react: (message: Message, emoji: string, on: boolean) =>
      attempt(() =>
        call(`/chat/messages/${message._id}/reactions`, {
          method: 'POST',
          body: { emoji, on },
        }),
      ),
    pin: (message: Message, pinned: boolean) =>
      attempt(
        () =>
          call(`/chat/messages/${message._id}/pin`, {
            method: 'PUT',
            body: { pinned },
          }),
        pinned ? 'Pinned' : 'Unpinned',
      ),
    report: setReporting,
    jump,
    profile: setPerson,
  };
  const latestActions = useRef(latest);
  useEffect(() => {
    latestActions.current = latest;
  });
  const [actions] = useState<MessageActions>(() => ({
    reply: (message) => latestActions.current.reply(message),
    edit: (message) => latestActions.current.edit(message),
    remove: (message) => void latestActions.current.remove(message),
    react: (...args) => void latestActions.current.react(...args),
    pin: (...args) => void latestActions.current.pin(...args),
    report: (message) => latestActions.current.report(message),
    jump: (id) => void latestActions.current.jump(id),
    profile: (username) => latestActions.current.profile(username),
  }));

  // A notification leads to one message.
  const { state } = useLocation() as { state: { jump?: string } | null };
  const wanted = useRef(state?.jump);
  useEffect(() => {
    if (!r.loaded || !wanted.current) return;
    const id = wanted.current;
    wanted.current = undefined;
    // Only this once, not again after reloading the page.
    navigate('.', { replace: true, state: null });
    actions.jump(id);
  }, [r.loaded, navigate, actions]);

  const nameOf = (username: string) =>
    room?.members.find((m) => m.user.username === username)?.user.name ??
    username;
  const typing = r.typing.map(nameOf);
  const online = room?.members.filter((m) => m.online).length ?? 0;
  const toggle = (next: PanelName) =>
    setPanel((old) => (old === next ? null : next));

  if (r.error && r.error.status >= 400) {
    return <NoRoom name={name} problem={r.error} onRetry={r.tryAgain} />;
  }

  const headerButton = (Icon: LucideIcon, text: string, which: PanelName) => (
    <button
      className="icon-button"
      onClick={() => toggle(which)}
      aria-pressed={panel === which}
      aria-label={text}
      title={text}
    >
      <Icon size={20} />
    </button>
  );

  return (
    <div className="flex h-full min-w-0">
      <section
        aria-label={`Room ${name}`}
        className="flex min-w-0 flex-1 flex-col"
      >
        <header className="border-line flex items-center gap-1 border-b px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 sm:px-4">
          <Link
            to="/"
            className="icon-button md:hidden"
            aria-label="Your rooms"
          >
            <ArrowLeft size={22} />
          </Link>
          <button
            className="hover:bg-field flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-left"
            onClick={() => toggle('about')}
            aria-label={`About #${name}`}
          >
            <RoomTile room={{ name, icon: room?.icon ?? '' }} size={40} />
            <span className="min-w-0">
              <span className="flex items-center gap-1.5">
                <h2 className="truncate text-lg leading-tight font-bold">
                  #{name}
                </h2>
                {room?.visibility === 'private' && (
                  <Lock size={14} className="text-soft shrink-0" />
                )}
              </span>
              <span className="text-soft block truncate text-sm">
                {room
                  ? room.description ||
                    `${room.members.length} ${room.members.length === 1 ? 'member' : 'members'}`
                  : '\u00a0'}
              </span>
            </span>
          </button>
          {headerButton(Search, 'Search messages', 'search')}
          <span className="max-sm:hidden">
            {headerButton(Pin, 'Pinned messages', 'pins')}
          </span>
          <button
            className="icon-button flex w-auto gap-1.5 px-3 font-semibold tabular-nums"
            onClick={() => toggle('people')}
            aria-pressed={panel === 'people'}
            aria-label={`People, ${online} online`}
            title="People"
          >
            <Users size={20} />
            {online}
          </button>
          <span className="max-sm:hidden">
            {headerButton(Info, 'About this room', 'about')}
          </span>
        </header>

        {!connected && (
          <p role="status" className="bg-field px-5 py-1.5 text-sm font-medium">
            Connecting…
          </p>
        )}

        <div className="relative min-h-0 flex-1">
          <div
            ref={scroller}
            onScroll={onScroll}
            className="h-full overflow-y-auto overscroll-contain [overflow-anchor:none]"
            // Lets keyboard users scroll.
            tabIndex={0}
            role="region"
            aria-label="Messages"
          >
            <div
              ref={content}
              className="flex min-h-full flex-col justify-end px-3 py-3 sm:px-5"
            >
              {r.error ? (
                <div role="alert" className="m-auto text-center">
                  <p className="mb-3">{r.error.message}</p>
                  <button className="button" onClick={r.tryAgain}>
                    Try again
                  </button>
                </div>
              ) : (
                !r.loaded && <Loading />
              )}
              {r.hasMore && (
                <button
                  className="button-plain text-soft mx-auto text-sm"
                  onClick={() => void loadOlder()}
                  disabled={r.busy}
                >
                  {r.busy ? 'Loading…' : 'Show older messages'}
                </button>
              )}
              {r.loaded && !r.hasMore && (
                <div className="mt-auto pt-6 pb-2">
                  <RoomTile room={{ name, icon: room?.icon ?? '' }} size={64} />
                  <h3 className="mt-3 text-2xl font-bold">#{name}</h3>
                  <p className="text-soft mt-1 max-w-md">
                    {messages.length || waiting.length
                      ? 'This is where the conversation began.'
                      : 'Nobody has written here yet. Say the first thing.'}
                  </p>
                </div>
              )}
              <ol
                aria-label="Messages"
                aria-live="polite"
                aria-relevant="additions"
              >
                {rows.map(({ message, newDay, first, last }) => {
                  const mine = message.sender === me.username;
                  const seen = mine ? seenBy(message, r.readers) : [];
                  return (
                    <Fragment key={message._id}>
                      {newDay && (
                        <li className="text-soft mt-6 text-center text-sm font-medium">
                          {dayName(message.createdAt)}
                        </li>
                      )}
                      {message._id === firstNew && (
                        <li className="mt-5 flex items-center gap-3 text-sm font-semibold">
                          <span className="bg-accent h-0.5 flex-1 rounded-full" />
                          New
                          <span className="bg-accent h-0.5 flex-1 rounded-full" />
                        </li>
                      )}
                      <MessageItem
                        message={message}
                        first={first || message._id === firstNew}
                        last={last}
                        me={me.username}
                        role={role}
                        muted={muted}
                        seenText={
                          seen.length
                            ? `Seen by ${listNames(seen.map(nameOf))}`
                            : 'Sent'
                        }
                        showSeen={message === myLast}
                        found={found === message._id}
                        actions={actions}
                      />
                    </Fragment>
                  );
                })}
                {waiting.map((item) => (
                  <OutgoingItem
                    key={item.clientId}
                    item={item}
                    onRetry={() => chat.retry(item.clientId)}
                    onDiscard={() => chat.discard(item.clientId)}
                  />
                ))}
              </ol>
            </div>
          </div>
          {(!atBottom || hasNewer) && (
            <button
              className={`shadow-float absolute bottom-3 left-1/2 flex min-h-11 -translate-x-1/2 items-center gap-2 rounded-full px-4 text-sm font-semibold ${missed ? 'bg-accent text-on-accent' : 'bg-raised text-ink'}`}
              onClick={() => void goToNewest()}
            >
              <ArrowDown size={18} />
              {missed
                ? `${missed} new ${missed === 1 ? 'message' : 'messages'}`
                : 'Newest messages'}
            </button>
          )}
        </div>

        <p
          aria-live="polite"
          className="text-soft flex h-6 items-center gap-2 px-4 text-sm sm:px-6"
        >
          {typing.length > 0 && (
            <>
              <span className="flex gap-1" aria-hidden="true">
                {[0, 0.15, 0.3].map((delay) => (
                  <span
                    key={delay}
                    className="typing-dot bg-soft size-1.5 rounded-full"
                    style={{ animationDelay: `${delay}s` }}
                  />
                ))}
              </span>
              <span className="truncate">
                {listNames(typing)} {typing.length === 1 ? 'is' : 'are'} typing
              </span>
            </>
          )}
        </p>
        {muted ? (
          <p className="bg-field text-soft m-3 rounded-2xl px-4 py-3 text-center sm:mx-5">
            An admin has muted you until {clockTime(room!.mutedUntil!)}. You can
            still read.
          </p>
        ) : (
          <Composer
            // A fresh box for each message being edited.
            key={editing?._id ?? 'new'}
            room={name}
            members={room?.members ?? []}
            replyTo={quote}
            editing={editing}
            onCancel={() => {
              setReplyTo(null);
              setEditing(null);
            }}
            onEdit={(message, text) =>
              attempt(() =>
                call(`/chat/messages/${message._id}`, {
                  method: 'PATCH',
                  body: { content: text },
                }),
              )
            }
            onEditLast={() => {
              if (myLast && !myLast.deleted) setEditing(myLast);
            }}
            onTyping={r.sendTyping}
            onSent={() => void goToNewest()}
          />
        )}
      </section>

      {panel && room && (
        <RoomPanel
          key={panel}
          panel={panel}
          room={room}
          me={me.username}
          onPanel={setPanel}
          onClose={() => setPanel(null)}
          onJump={(id) => {
            if (!matchMedia('(min-width: 80rem)').matches) setPanel(null);
            void jump(id);
          }}
          onPerson={setPerson}
        />
      )}
      {person && (
        <ProfileCard
          username={person}
          room={room}
          onClose={() => setPerson(null)}
        />
      )}
      {reporting && (
        <ReportDialog message={reporting} onClose={() => setReporting(null)} />
      )}
    </div>
  );
}

function Loading() {
  return (
    <div role="status" className="mt-auto space-y-4 pb-2">
      <span className="sr-only">Loading messages…</span>
      {[56, 40, 64, 32].map((width, i) => (
        <div
          key={width}
          className={`bg-field h-11 animate-pulse rounded-2xl ${i % 3 === 2 ? 'ml-auto' : ''}`}
          style={{ width: `${width}%` }}
        />
      ))}
    </div>
  );
}

/** Full, closed to you, or not there at all. */
function NoRoom({
  name,
  problem,
  onRetry,
}: {
  name: string;
  problem: Problem;
  onRetry: () => void;
}) {
  const [creating, setCreating] = useState(false);
  const missing = problem.status === 404;
  return (
    <div className="m-auto flex h-full max-w-md flex-col items-start justify-center p-6">
      <RoomTile room={{ name, icon: '' }} size={64} />
      <h2 className="mt-4 text-3xl font-bold">
        {missing ? `There is no #${name} for you to open` : `#${name}`}
      </h2>
      <p className="text-soft mt-2" role="alert">
        {missing
          ? 'The room does not exist, or it is private. For a private room, ask someone who runs it for an invitation.'
          : `${problem.message}.`}
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        {missing ? (
          <button className="button" onClick={() => setCreating(true)}>
            Create #{name}
          </button>
        ) : (
          <button className="button" onClick={onRetry}>
            Try again
          </button>
        )}
        <Link to="/discover" className="button-quiet">
          Find other rooms
        </Link>
      </div>
      {creating && (
        <CreateRoomDialog
          name={name}
          onClose={() => setCreating(false)}
          onCreated={onRetry}
        />
      )}
    </div>
  );
}
