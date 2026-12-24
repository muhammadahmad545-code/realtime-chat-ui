import { ArrowDown, ArrowLeft, Users } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link } from 'react-router-dom';
import { useChat } from '../lib/chat';
import { dayName } from '../lib/dates';
import { listNames, seenBy, toRows } from '../lib/messages';
import { useRoom } from '../lib/useRoom';
import Composer from './Composer';
import Dialog from './Dialog';
import MessageItem, { OutgoingItem } from './MessageItem';
import PeopleList from './PeopleList';

const NEAR_BOTTOM_PX = 80;

export default function RoomView({ room }: { room: string }) {
  const { me, connected, outbox, retry, discard, setOpenRoom } = useChat();
  const r = useRoom(room);
  const { messages, markSeen, loadOlder } = r;
  const [people, setPeople] = useState(false);
  const [atBottom, setAtBottom] = useState(true);
  /** The newest message when you scrolled away from the bottom. */
  const [leftAt, setLeftAt] = useState('');
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  const rows = useMemo(() => toRows(messages), [messages]);
  const saved = useMemo(
    () => new Set(messages.map((m) => m.clientId).filter(Boolean)),
    [messages],
  );
  const waiting = outbox.filter(
    (item) => item.room === room && !saved.has(item.clientId),
  );
  const myLast = messages.findLast((m) => m.sender === me.username)?._id;
  const missed = atBottom
    ? 0
    : messages.filter((m) => m._id > leftAt && m.sender !== me.username).length;

  useEffect(() => {
    setOpenRoom(room);
    return () => setOpenRoom(null);
  }, [room, setOpenRoom]);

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
  useLayoutEffect(() => {
    const box = scroller.current!;
    const firstId = messages[0]?._id ?? '';
    const old = before.current;
    if (!stick.current && old.firstId && firstId < old.firstId) {
      box.scrollTop += box.scrollHeight - old.height;
    }
    before.current = { firstId, height: box.scrollHeight };
  }, [messages]);

  const onScroll = () => {
    const box = scroller.current!;
    const near =
      box.scrollHeight - box.scrollTop - box.clientHeight < NEAR_BOTTOM_PX;
    stick.current = near;
    if (near !== atBottom) {
      setAtBottom(near);
      if (!near) setLeftAt(messages.at(-1)?._id ?? '');
    }
    before.current.height = box.scrollHeight;
    if (box.scrollTop < 120) void loadOlder();
  };

  // "Seen" only counts when the messages are really on screen.
  useEffect(() => {
    const check = () => {
      if (
        atBottom &&
        document.visibilityState === 'visible' &&
        document.hasFocus()
      )
        markSeen();
    };
    check();
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [atBottom, markSeen]);

  const typing = r.typing.filter((name) => name !== me.username);

  return (
    <div className="flex h-full min-w-0">
      <section
        aria-label={`Room ${room}`}
        className="flex min-w-0 flex-1 flex-col"
      >
        <header className="border-line flex items-center gap-1 border-b px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 sm:px-5">
          <Link to="/" className="icon-button md:hidden" aria-label="All rooms">
            <ArrowLeft size={22} />
          </Link>
          <h2 className="min-w-0 flex-1 truncate text-lg font-bold">#{room}</h2>
          <button
            className="button-plain text-sm lg:hidden"
            onClick={() => setPeople(true)}
          >
            <Users size={18} />
            {r.users.length} online
          </button>
        </header>

        {!connected && (
          <p
            role="status"
            className="bg-accent text-on-accent px-5 py-1.5 text-sm font-medium"
          >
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
                  <p className="mb-3">{r.error}</p>
                  <button className="button" onClick={r.tryAgain}>
                    Try again
                  </button>
                </div>
              ) : (
                !r.loaded && (
                  <p className="text-soft m-auto">Loading messages…</p>
                )
              )}
              {r.hasMore && (
                <button
                  className="button-plain text-soft mx-auto text-sm"
                  onClick={() => void loadOlder()}
                  disabled={r.loadingOlder}
                >
                  {r.loadingOlder ? 'Loading…' : 'Show older messages'}
                </button>
              )}
              {r.loaded && !r.error && !messages.length && !waiting.length && (
                <div className="m-auto max-w-xs text-center">
                  <p className="text-lg font-bold">
                    Nobody has written here yet
                  </p>
                  <p className="text-soft">
                    Send the first message and #{room} appears in everyone’s
                    list.
                  </p>
                </div>
              )}
              <ol
                aria-label="Messages"
                aria-live="polite"
                aria-relevant="additions"
              >
                {rows.map((row) => {
                  const { message, newDay } = row;
                  const mine = message.sender === me.username;
                  return [
                    newDay && (
                      <li
                        key={`day-${message._id}`}
                        className="text-soft mt-6 text-center text-sm font-medium"
                      >
                        {dayName(message.createdAt)}
                      </li>
                    ),
                    <MessageItem
                      key={message._id}
                      row={row}
                      mine={mine}
                      seen={mine ? seenBy(message, r.readers) : []}
                      showSeen={message._id === myLast}
                    />,
                  ];
                })}
                {waiting.map((item) => (
                  <OutgoingItem
                    key={item.clientId}
                    item={item}
                    onRetry={() => retry(item.clientId)}
                    onDiscard={() => discard(item.clientId)}
                  />
                ))}
              </ol>
            </div>
          </div>
          {!atBottom && (
            <button
              className="bg-brand text-on-brand absolute bottom-3 left-1/2 flex min-h-11 -translate-x-1/2 items-center gap-2 rounded-full px-4 text-sm font-semibold shadow-lg"
              onClick={() => toBottom(true)}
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
        <Composer
          room={room}
          onTyping={r.sendTyping}
          onSent={() => {
            stick.current = true;
            toBottom();
          }}
        />
      </section>

      <aside
        aria-label="People online"
        className="border-line hidden w-60 shrink-0 overflow-y-auto border-l p-4 lg:block"
      >
        <h3 className="mb-2 font-bold">{r.users.length} online</h3>
        <PeopleList users={r.users} me={me.username} />
      </aside>
      {people && (
        <Dialog
          title={`${r.users.length} online`}
          onClose={() => setPeople(false)}
        >
          <PeopleList users={r.users} me={me.username} />
        </Dialog>
      )}
    </div>
  );
}
