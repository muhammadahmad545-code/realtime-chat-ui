import {
  ArrowDown,
  ArrowLeft,
  CalendarSearch,
  EllipsisVertical,
  FileDown,
  ImageIcon,
  Info,
  Lock,
  Pin,
  Search,
  Star,
  Timer,
  UsersRound,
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
import { CALL_KINDS, canCallIn } from '../lib/callKinds';
import { useCalls } from '../lib/calls';
import { useChat } from '../lib/chat';
import { saveChat } from '../lib/chatFile';
import { usualBackdrop } from '../lib/choices';
import { dayName, idAt, inSentence, lastSeen, untilTime } from '../lib/dates';
import { useBlock } from '../lib/direct';
import {
  canEdit,
  celebrates,
  GONE,
  isDirect,
  isGone,
  isNews,
  isOwnNotes,
  KEEP_TIMES,
  listNames,
  mayWrite,
  newestOf,
  plainText,
  preview,
  runsOver,
  seenBy,
  sentence,
  titleOf,
  toDays,
  toQuote,
  type Gone,
} from '../lib/messages';
import { lookedAt, rememberLooked } from '../lib/looked';
import type {
  Answer,
  GameKind,
  HistoryPage,
  Member,
  Message,
  User,
} from '../lib/types';
import { stillAt } from '../lib/stillAt';
import { useUi } from '../lib/ui';
import { mineOf } from '../lib/useNotify';
import { useRoom, type Problem } from '../lib/useRoom';
import { useStar } from '../lib/useStar';
import Avatar from './Avatar';
import Celebration from './Celebration';
import ChatDialogs, { type ChatDialog } from './ChatDialogs';
import ChatMenu from './ChatMenu';
import { NextEvent } from './ComingUp';
import Composer from './Composer';
import DeleteDialog from './DeleteDialog';
import ForwardDialog from './ForwardDialog';
import GoToDay from './GoToDay';
import MessageItem, { OutgoingItem } from './MessageItem';
import { MenuItem } from './Menu';
import type { ChangeList } from './ChecklistCard';
import type { MessageActions } from './MessageMenu';
import OnceViewer from './OnceViewer';
import PeopleDialog from './PeopleDialog';
import PictureViewer from './PictureViewer';
import ProfileCard from './ProfileCard';
import RemindDialog from './RemindDialog';
import ReportDialog from './ReportDialog';
import RoomPanel, { type PanelName } from './RoomPanel';
import RoomTile from './RoomTile';
import StickerDialog from './StickerDialog';
import { useMinute } from '../lib/useMinute';

const NEAR_BOTTOM_PX = 80;
const FOUND_MS = 2000;
const CELEBRATION_MS = 4000;
const NOT_LOADED = 'Could not load the messages. Please try again.';

const PEOPLE_TITLES = {
  info: 'Seen and reactions',
  votes: 'Votes',
  answers: 'Who comes',
};

/** The panel is a column next to the messages then, else it covers them. */
const isWide = () => matchMedia('(min-width: 80rem)').matches;

/** Kept in the browser's history, so the back button of a phone closes the panel. */
interface RoomState {
  /** Opened from another page of the app, so there is something to go back to. */
  came?: boolean;
  panel?: PanelName | null;
  /** Opening the panel added a step to go back over. */
  pushed?: boolean;
  /** A message to show first. */
  jump?: string | null;
  /** Came from the list of events, to make a new one here. */
  plan?: boolean;
}

export default function RoomView({ name }: { name: string }) {
  const chat = useChat();
  const { me, connected, socket, call, outbox, setReading } = chat;
  useMinute();
  const { confirm, attempt, toast } = useUi();
  const navigate = useNavigate();
  const stick = useRef(true);
  const r = useRoom(name, stick);
  const { room, messages, hasNewer, markSeen, loadOlder, loadNewer } = r;

  const { state, search } = useLocation() as {
    state: RoomState | null;
    search: string;
  };
  /** From a notification or a calendar. */
  const linked = new URLSearchParams(search).get('message');
  const direct = isDirect(name);
  const panel = state?.panel ?? null;
  const setPanel = (next: PanelName | null) => {
    if (!next && state?.pushed) navigate(-1);
    else {
      navigate('.', {
        replace: !!panel || !next,
        state: { ...state, panel: next, pushed: !panel || state?.pushed },
      });
    }
  };
  const [atBottom, setAtBottom] = useState(true);
  /** The newest message when you scrolled away from the bottom. */
  const [leftAt, setLeftAt] = useState('');
  const [chosenReply, setReplyTo] = useState<Message | null>(null);
  const [chosenEdit, setEditing] = useState<Message | null>(null);
  const [reporting, setReporting] = useState<Message | null>(null);
  const [deleting, setDeleting] = useState<Message | null>(null);
  const [forwarding, setForwarding] = useState<Message | null>(null);
  /** The lists of people about one message. */
  const [people, setPeople] = useState<{
    id: string;
    of: 'info' | 'votes' | 'answers';
  } | null>(null);
  const [reminding, setReminding] = useState<Message | null>(null);
  /** Id of the message whose picture fills the screen. */
  const [viewing, setViewing] = useState('');
  const [sticker, setSticker] = useState<Message | null>(null);
  /** A picture that can be looked at once. */
  const [opening, setOpening] = useState<Message | null>(null);
  const [looked, setLooked] = useState(lookedAt);
  /** Where the button of the three dots is, when its menu is open. */
  const [menu, setMenu] = useState<DOMRect | null>(null);
  const [dialog, setDialog] = useState<ChatDialog | null>(null);
  const { engine } = useCalls();
  const [pickingDay, setPickingDay] = useState(false);
  const star = useStar();
  const pictures = useMemo(
    () => messages.filter((message) => message.image),
    [messages],
  );
  const [party, setParty] = useState('');
  const [person, setPerson] = useState<string | null>(null);
  const [target, setTarget] = useState('');
  const [found, setFound] = useState('');
  /** Kept while the panel is closed, to look at the next result. */
  const [searched, setSearched] = useState('');
  const header = useRef<HTMLElement>(null);
  const side = useRef<HTMLElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);

  const stopViewing = useCallback(() => setViewing(''), []);
  // As they are now. You cannot answer or change what was deleted in the meantime.
  const replyTo = newestOf(messages, chosenReply);
  const editing = newestOf(messages, chosenEdit);
  const quote = useMemo(() => replyTo && toQuote(replyTo), [replyTo]);
  const role = room?.role ?? 'member';
  const muted = !!room?.mutedUntil;
  /** Nothing can be done here any more, only read. */
  const readOnly = !!room?.blocked || room?.person?.username === GONE;
  const silent = !!room && !mayWrite(room);
  const days = useMemo(() => toDays(messages), [messages]);
  const saved = useMemo(
    () => new Set(messages.map((m) => m.clientId).filter(Boolean)),
    [messages],
  );
  const isNewSince = (message: Message, id: string) =>
    message._id > id &&
    message.sender !== me.username &&
    !message.deleted &&
    isNews(message);
  const waiting = outbox.filter(
    (item) => item.room === name && !saved.has(item.clientId),
  );
  const myLast = messages.findLast((m) => m.sender === me.username);
  const missed = atBottom
    ? 0
    : hasNewer
      ? (chat.rooms?.find((one) => one.name === name)?.unread ?? 0)
      : messages.filter((m) => isNewSince(m, leftAt)).length;
  /** The first message you had not read when you came in. */
  const firstNew =
    r.readBefore && messages.find((m) => isNewSince(m, r.readBefore!))?._id;

  useEffect(() => {
    const leave = (event: { room: string }) => {
      if (event.room === name) navigate('/', { replace: true });
    };
    socket.on('removed', leave);
    return () => void socket.off('removed', leave);
  }, [socket, name, navigate]);

  // Not for the history: only when it is said now, while you are here.
  useEffect(() => {
    const celebrate = (message: Message) => {
      const here = document.visibilityState === 'visible';
      if (message.room === name && here && celebrates(message.content)) {
        setParty(message._id);
      }
    };
    socket.on('message', celebrate);
    return () => void socket.off('message', celebrate);
  }, [socket, name]);
  useEffect(() => {
    if (!party) return;
    const timer = setTimeout(() => setParty(''), CELEBRATION_MS);
    return () => clearTimeout(timer);
  }, [party]);

  // The same for what has disappeared.
  useEffect(() => {
    const drop = (gone: Gone) => {
      const keep = (old: Message | null) =>
        old?.room === gone.room && isGone(gone, old._id) ? null : old;
      setReplyTo(keep);
      setEditing(keep);
    };
    socket.on('messages:gone', drop);
    return () => void socket.off('messages:gone', drop);
  }, [socket]);

  const toBottom = useCallback((smooth = false) => {
    const box = scroller.current;
    box?.scrollTo({
      top: box.scrollHeight,
      behavior:
        smooth && document.documentElement.dataset.movement !== 'less'
          ? 'smooth'
          : 'instant',
    });
  }, []);

  // Stay at the bottom while pictures load, the keyboard opens or the box grows.
  const { closed } = r;
  useEffect(() => {
    // A chat that is closed to you has no messages on screen.
    if (closed) return;
    const observer = new ResizeObserver(() => stick.current && toBottom());
    observer.observe(content.current!);
    observer.observe(scroller.current!);
    return () => observer.disconnect();
  }, [toBottom, closed]);

  // When older messages are added above, keep looking at the same message.
  const before = useRef({ firstId: '', height: 0 });
  /** On the way back from old messages to the newest. */
  const goingDown = useRef(false);
  useLayoutEffect(() => {
    const box = scroller.current;
    if (!box) return;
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
  }, [messages, hasNewer, toBottom, closed]);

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
        // On a small screen the panel is on top of the messages.
        (!panel || isWide()) &&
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
  }, [atBottom, hasNewer, markSeen, name, setReading, panel]);
  useEffect(() => () => setReading(null), [setReading]);

  const goToNewest = async () => {
    if (hasNewer) {
      goingDown.current = true;
      const result = await r.loadNewest();
      if (result !== 'shown') {
        goingDown.current = false;
        if (result === 'failed') toast(NOT_LOADED, true);
        return;
      }
    } else {
      stick.current = true;
      toBottom(true);
    }
    setAtBottom(true);
  };

  // Sent when the connection came back, while you were reading old messages.
  const { onSaved } = chat;
  useEffect(
    () =>
      onSaved((message) => {
        if (message.room === name && hasNewer && !goingDown.current) {
          toast('Your message was sent. It is at the end of the chat.');
        }
      }),
    [onSaved, name, hasNewer, toast],
  );

  /** Shows the first message of a day, or of the next day that has one. */
  const goToDay = (day: Date, begin: boolean) =>
    attempt(async () => {
      const { messages } = await call<HistoryPage>(
        `/chat/${name}?around=${idAt(day)}`,
      );
      const start = day.toISOString();
      const first =
        messages.find(({ createdAt }) => createdAt >= start) ?? messages.at(-1);
      if (!first) return toast('Nothing is written here yet');
      if (!begin && dayName(first.createdAt) !== dayName(start)) {
        toast(
          `There are no messages from that day. This is from ${inSentence(first.createdAt)}.`,
        );
      }
      await jump(first._id);
    });

  const jump = async (id: string) => {
    stick.current = false;
    goingDown.current = false;
    setTarget(id);
    if (messages.some((m) => m._id === id)) return;
    const result = await r.loadAround(id);
    // Another jump, or the way back to the newest, has taken over.
    if (result === 'shown' || result === 'late') return;
    setTarget('');
    toast(
      result === 'gone' ? 'This message is not here any more' : NOT_LOADED,
      true,
    );
  };

  /** The server answers with the new version of the message. */
  const change = (path: string, method: string, body?: object) =>
    attempt(async () => r.update(await call<Message>(path, { method, body })));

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
    remove: setDeleting,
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
    forward: setForwarding,
    save: star,
    info: ({ _id }: Message) => setPeople({ id: _id, of: 'info' }),
    votes: ({ _id }: Message) => setPeople({ id: _id, of: 'votes' }),
    vote: ({ _id }: Message, options: number[]) =>
      change(`/chat/messages/${_id}/vote`, 'PUT', { options }),
    closePoll: async (message: Message) => {
      const yes = await confirm({
        title: 'End this poll?',
        text: 'The result stays, but nobody can vote any more. This cannot be undone.',
        action: 'End poll',
      });
      if (!yes) return;
      await attempt(() =>
        call(`/chat/messages/${message._id}/close`, { method: 'POST' }),
      );
    },
    answer: ({ _id }: Message, answer: Answer | null) =>
      change(`/events/${_id}/answer`, 'PUT', answer ? { answer } : {}),
    list: ({ _id }: Message, ...[method, item, body]: Parameters<ChangeList>) =>
      change(`/lists/${_id}/items${item ? `/${item}` : ''}`, method, body),
    move: ({ _id, game }: Message, place: number) =>
      change(`/games/${_id}/moves`, 'POST', { place, turn: game!.moves }),
    giveUp: async ({ _id, game }: Message) => {
      const yes =
        !game?.players[1] ||
        (await confirm({
          title: 'Give up?',
          text: 'The other player wins this game.',
          action: 'Give up',
          cancel: 'Keep playing',
        }));
      if (yes) await change(`/games/${_id}/give-up`, 'POST');
    },
    play: (game: GameKind) => {
      chat.send({ room: name, content: '', game });
      void goToNewest();
    },
    paid: ({ _id }: Message, share: number, paid: boolean) =>
      change(`/bills/${_id}/paid`, 'PUT', { share, paid }),
    once: setOpening,
    call: (video: boolean) => startCall(video),
    answers: ({ _id }: Message) => setPeople({ id: _id, of: 'answers' }),
    cancelEvent: async (message: Message) => {
      const yes = await confirm({
        title: 'Cancel this event?',
        text: 'Everyone who wanted to come is told. This cannot be undone.',
        action: 'Cancel event',
        cancel: 'Keep it',
        danger: true,
      });
      if (!yes) return;
      await attempt(() =>
        call(`/events/${message._id}/cancel`, { method: 'POST' }),
      );
    },
    remind: setReminding,
    picture: ({ _id }: Message) => setViewing(_id),
    sticker: setSticker,
    jump,
    profile: setPerson,
  };
  const removeMessage = ({ _id }: Message, forAll: boolean) =>
    attempt(
      () =>
        forAll
          ? call(`/chat/messages/${_id}`, { method: 'DELETE' })
          : call(`/chat/messages/${_id}/hide`, { method: 'POST' }),
      forAll ? undefined : 'Deleted for you',
    );
  const latestActions = useRef(latest);
  useEffect(() => {
    latestActions.current = latest;
  });
  const [actions] = useState<MessageActions>(() => ({
    reply: (message) => latestActions.current.reply(message),
    edit: (message) => latestActions.current.edit(message),
    remove: (message) => latestActions.current.remove(message),
    react: (...args) => void latestActions.current.react(...args),
    pin: (...args) => void latestActions.current.pin(...args),
    report: (message) => latestActions.current.report(message),
    forward: (message) => latestActions.current.forward(message),
    save: (...args) => void latestActions.current.save(...args),
    info: (message) => latestActions.current.info(message),
    votes: (message) => latestActions.current.votes(message),
    vote: (...args) => latestActions.current.vote(...args),
    closePoll: (message) => void latestActions.current.closePoll(message),
    answer: (...args) => latestActions.current.answer(...args),
    answers: (message) => latestActions.current.answers(message),
    list: (...args) => latestActions.current.list(...args),
    move: (...args) => latestActions.current.move(...args),
    giveUp: (message) => void latestActions.current.giveUp(message),
    play: (kind) => latestActions.current.play(kind),
    paid: (...args) => latestActions.current.paid(...args),
    once: (message) => latestActions.current.once(message),
    call: (video) => latestActions.current.call(video),
    cancelEvent: (message) => void latestActions.current.cancelEvent(message),
    remind: (message) => latestActions.current.remind(message),
    picture: (message) => latestActions.current.picture(message),
    sticker: (message) => latestActions.current.sticker(message),
    jump: (id) => void latestActions.current.jump(id),
    profile: (username) => latestActions.current.profile(username),
  }));

  // A notification or a search result leads to one message.
  useEffect(() => {
    const id = state?.jump ?? linked;
    if (!r.loaded || !id || !stillAt(`/chat/${name}`)) return;
    // Only this once, not again after reloading the page.
    navigate('.', { replace: true, state: { ...state, jump: null } });
    actions.jump(id);
  }, [r.loaded, state, linked, name, navigate, actions]);

  // A click anywhere else, or Escape, closes the panel.
  const closePanel = useRef(() => {});
  useEffect(() => {
    closePanel.current = () => setPanel(null);
  });
  useEffect(() => {
    if (!panel) return;
    let outside = false;
    const press = (event: PointerEvent) => {
      const path = event.composedPath();
      // The buttons in the header switch between the parts of the panel.
      // So does the menu, which is a dialog.
      outside =
        ![side, header].some((part) => path.includes(part.current!)) &&
        !path.some((part) => part instanceof HTMLDialogElement);
    };
    const click = (event: MouseEvent) => {
      const selecting = getSelection()?.isCollapsed === false;
      // A link already leads somewhere else.
      const link = event
        .composedPath()
        .some((part) => part instanceof HTMLAnchorElement);
      if (outside && !selecting && !link) closePanel.current();
      outside = false;
    };
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      const { target } = event;
      // The browser empties a search box first.
      const clears =
        target instanceof HTMLInputElement &&
        target.type === 'search' &&
        target.value;
      if (!clears) closePanel.current();
    };
    window.addEventListener('pointerdown', press);
    window.addEventListener('click', click);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('pointerdown', press);
      window.removeEventListener('click', click);
      window.removeEventListener('keydown', key);
    };
  }, [panel]);

  const nameOf = (username: string) =>
    room?.members.find((m) => m.user.username === username)?.user.name ??
    username;
  const typing = r.typing.map(nameOf);
  const listed = people && messages.find((m) => m._id === people.id);
  const online = room?.members.filter((m) => m.online).length ?? 0;
  const toggle = (next: PanelName) => setPanel(panel === next ? null : next);
  /** What your list says, while the rest is still loading. */
  const known = room ?? chat.rooms?.find((one) => one.name === name);
  const title = known ? titleOf(known) : '';
  const other = known?.person ?? null;
  const notes = !!known && isOwnNotes(known, me.username);
  const canCall = !!room && canCallIn(room, me.username);
  const saveAll = () => {
    toast('Saving the chat…');
    return attempt(
      () => saveChat(call, name, title, me.username),
      'The chat is saved in your downloads',
    );
  };
  const startCall = (video: boolean) => {
    if (other) void engine.start(name, other, video);
  };
  const { colour, backdrop } = known
    ? mineOf(known, chat)
    : { colour: '', backdrop: '' };
  const picture = (size: number) =>
    !direct ? (
      <RoomTile room={known ?? { name, icon: '' }} size={size} />
    ) : other ? (
      <Avatar user={other} size={size} />
    ) : (
      <span
        className="bg-field shrink-0 rounded-full"
        style={{ width: size, height: size }}
      />
    );
  const about = !room
    ? '\u00a0'
    : notes
      ? 'Only you can see this'
      : other
        ? [
            // Before the first message, and after blocking, neither of the two can see it.
            online > 1
              ? 'Online'
              : room.lastSeen && !room.blocked && lastSeen(room.lastSeen),
            other.status,
          ]
            .filter(Boolean)
            .join(', ')
        : room.members.length === 1
          ? 'Only you so far'
          : listFirst(room.members, me.username);

  if (r.closed) {
    return (
      <NoRoom
        name={name}
        title={title}
        problem={r.error!}
        onRetry={r.tryAgain}
      />
    );
  }

  return (
    <div className="flex h-full min-w-0">
      <section
        aria-label={direct ? `Conversation with ${title}` : `Group ${title}`}
        // The look that was chosen for this chat, if there is one.
        data-colour={colour || undefined}
        data-backdrop={backdrop || (colour && usualBackdrop()) || undefined}
        className="bg-canvas relative flex min-w-0 flex-1 flex-col"
      >
        <header
          ref={header}
          className="border-line bg-raised @container relative z-20 flex items-center gap-1 border-b px-2 pt-[max(0.5rem,var(--safe-top))] pb-2 sm:px-4"
        >
          <Link
            to="/"
            replace
            className="icon-button md:hidden"
            aria-label={state?.came ? 'Back' : 'Your chats'}
            // Really back, so the phone's own back button does not lead in here again.
            onClick={(event) => {
              if (!state?.came) return;
              event.preventDefault();
              navigate(state.pushed ? -2 : -1);
            }}
          >
            <ArrowLeft size={22} />
          </Link>
          <button
            className="hover:bg-field flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-left"
            onClick={() => toggle('about')}
            aria-pressed={panel === 'about'}
            aria-label={`${direct ? 'Contact' : 'Group'} info: ${title}`}
          >
            {picture(40)}
            <span className="min-w-0">
              <span className="flex items-center gap-1.5">
                <h2
                  dir="auto"
                  className="truncate text-lg leading-tight font-bold"
                >
                  {title || '\u00a0'}
                </h2>
                {room?.visibility === 'private' && !direct && (
                  <Lock size={14} className="text-soft shrink-0" />
                )}
              </span>
              <span className="text-soft block truncate text-sm">{about}</span>
            </span>
          </button>
          {canCall &&
            CALL_KINDS.map(([Icon, text, video]) => (
              <button
                key={text}
                className={`icon-button ${video ? '@max-[20rem]:hidden' : '@max-[16rem]:hidden'}`}
                aria-label={text}
                onClick={() => startCall(video)}
              >
                <Icon size={20} />
              </button>
            ))}
          <button
            // With large text on a small phone the name needs the room. The menu has all of it.
            className="icon-button @max-[28rem]:hidden"
            onClick={() => toggle('search')}
            aria-pressed={panel === 'search'}
            aria-label="Search messages"
          >
            <Search size={20} />
          </button>
          {!direct && (
            <button
              className="icon-button flex w-auto gap-1.5 px-3 font-semibold tabular-nums @max-[18.9rem]:hidden"
              onClick={() => toggle('people')}
              aria-pressed={panel === 'people'}
              aria-label={online ? `Members, ${online} online` : 'Members'}
            >
              <UsersRound size={20} />
              {online > 0 && online}
            </button>
          )}
          <button
            className="icon-button"
            onClick={(event) =>
              setMenu(event.currentTarget.getBoundingClientRect())
            }
            disabled={!room}
            aria-label="Chat menu"
            aria-haspopup="dialog"
          >
            <EllipsisVertical size={21} />
          </button>
        </header>

        {!connected && (
          <p role="status" className="bg-field px-5 py-1.5 text-sm font-medium">
            Connecting…
          </p>
        )}

        {connected && r.loaded && r.error && (
          <p role="alert" className="bg-field px-5 py-1.5 text-sm font-medium">
            {sentence(r.error.message)}{' '}
            <button className="link" onClick={r.tryAgain}>
              Try again
            </button>
          </p>
        )}
        {r.loaded && <NextEvent room={name} onJump={(id) => void jump(id)} />}
        {/* Read aloud: only what comes in now, not the history. */}
        <p role="log" className="sr-only">
          {r.heard && `${r.heard.name}: ${preview(r.heard)}`}
        </p>

        <div className="backdrop flex min-h-0 flex-1 flex-col">
          <div className="relative min-h-0 flex-1">
            {party && <Celebration key={party} />}
            <div
              ref={scroller}
              onScroll={onScroll}
              className="h-full overflow-x-hidden overflow-y-auto overscroll-contain [overflow-anchor:none]"
              // Lets keyboard users scroll.
              tabIndex={0}
              role="region"
              aria-label="Messages"
            >
              <div
                ref={content}
                className="flex min-h-full flex-col justify-end px-3 py-3 sm:px-5"
              >
                {r.error && !r.loaded ? (
                  <div role="alert" className="on-backdrop m-auto text-center">
                    <p className="mb-3">{sentence(r.error.message)}</p>
                    <button className="button" onClick={r.tryAgain}>
                      Try again
                    </button>
                  </div>
                ) : (
                  !r.loaded && <Loading />
                )}
                {r.hasMore && (
                  <button
                    className="button-plain text-soft mx-auto bg-(--behind-text) text-sm"
                    onClick={async () => {
                      if ((await loadOlder()) === 'failed') {
                        toast(NOT_LOADED, true);
                      }
                    }}
                    disabled={r.busy}
                  >
                    {r.busy ? 'Loading…' : 'Show older messages'}
                  </button>
                )}
                {r.loaded && !r.hasMore && (
                  <div className="on-backdrop mt-auto w-fit pt-6 pb-2">
                    {picture(64)}
                    <h3
                      dir="auto"
                      className="mt-3 text-left text-2xl font-bold wrap-anywhere"
                    >
                      {title}
                    </h3>
                    <p className="text-soft mt-1 max-w-md">
                      {notes
                        ? 'A place for your notes, links and lists. Nobody else can see it.'
                        : direct
                          ? 'Only you two can see this chat.'
                          : messages.length || waiting.length
                            ? 'This is the start of your chat.'
                            : 'There are no messages yet. Write the first one.'}
                    </p>
                  </div>
                )}
                <ol aria-label="Messages">
                  {days.map(({ day, rows }) => (
                    <li key={day}>
                      {/* Stays on top while you look at this day. */}
                      <div className="pointer-events-none sticky top-0 z-10 mt-6 flex justify-center">
                        <button
                          // A finger that aims at the message below must not open it; the menu has it too.
                          className="day pointer-events-auto pointer-coarse:pointer-events-none"
                          data-tip="Go to another day"
                          onClick={() => setPickingDay(true)}
                        >
                          {dayName(rows[0]!.message.createdAt)}
                        </button>
                      </div>
                      <ol>
                        {rows.map(({ message, first, last }) => {
                          const mine = message.sender === me.username;
                          const seen = mine ? seenBy(message, r.readers) : [];
                          return (
                            <Fragment key={message._id}>
                              {message._id === firstNew && (
                                <li className="on-backdrop mt-5 flex items-center gap-3 text-sm font-semibold">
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
                                other={direct ? title : undefined}
                                role={role}
                                over={runsOver(room, message.sender)}
                                muted={muted || readOnly}
                                silent={silent}
                                seenText={
                                  seen.length
                                    ? direct
                                      ? 'Seen'
                                      : `Seen by ${listNames(seen.map(nameOf))}`
                                    : 'Sent'
                                }
                                showSeen={message === myLast}
                                found={found === message._id}
                                looked={looked.has(message._id)}
                                saved={chat.saved.has(message._id)}
                                actions={actions}
                              />
                            </Fragment>
                          );
                        })}
                      </ol>
                    </li>
                  ))}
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
                className={`shadow-float absolute right-4 bottom-3 z-20 flex min-h-11 items-center gap-2 rounded-full text-sm font-semibold transition hover:-translate-y-0.5 sm:right-6 ${missed ? 'bg-accent text-on-accent px-4' : 'bg-raised text-ink border-line size-11 justify-center border'}`}
                data-tip={missed ? undefined : 'Newest messages'}
                onClick={() => void goToNewest()}
              >
                <ArrowDown size={19} aria-hidden="true" />
                {missed ? (
                  `${missed} new ${missed === 1 ? 'message' : 'messages'}`
                ) : (
                  <span className="sr-only">Newest messages</span>
                )}
              </button>
            )}
          </div>

          <p
            aria-live="polite"
            className="text-soft flex h-6 items-center gap-2 px-4 text-sm not-empty:bg-(--behind-text) sm:px-6"
          >
            {!typing.length && !!room?.keepHours && (
              <>
                <Timer size={15} aria-hidden="true" className="shrink-0" />
                <span className="truncate">
                  New messages disappear after {KEEP_TIMES[room.keepHours]}
                </span>
              </>
            )}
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
                  {listNames(typing)} {typing.length === 1 ? 'is' : 'are'}{' '}
                  typing
                </span>
              </>
            )}
          </p>
          {other && (other.username === GONE || room?.blocked) ? (
            <CannotWrite person={other} />
          ) : muted ? (
            <p className="closed-box">
              An admin has muted you until {untilTime(room!.mutedUntil!)}. You
              can still read.
            </p>
          ) : silent ? (
            <p className="closed-box">
              Only admins can write in this group. You can react and vote.
            </p>
          ) : (
            <Composer
              // A fresh box for each message being edited.
              key={editing?._id ?? 'new'}
              room={name}
              title={title}
              direct={direct}
              other={other?.username}
              members={direct ? [] : (room?.members ?? [])}
              everyone={room?.members.map(({ user }) => user) ?? []}
              mayCallAll={!direct && role !== 'member'}
              replyTo={quote}
              editing={editing}
              onCancel={() => {
                setReplyTo(null);
                setEditing(null);
              }}
              onEdited={(message) =>
                // Not another one they have started to change since.
                setEditing((old) => (old?._id === message._id ? null : old))
              }
              onEdit={(message, text) =>
                attempt(() =>
                  call(`/chat/messages/${message._id}`, {
                    method: 'PATCH',
                    body: { content: text },
                  }),
                )
              }
              onEditLast={() => {
                if (myLast && canEdit(myLast)) setEditing(myLast);
              }}
              onTyping={r.sendTyping}
              onSent={() => void goToNewest()}
              plan={!!state?.plan}
              onPlanned={() =>
                navigate('.', {
                  replace: true,
                  state: { ...state, plan: false },
                })
              }
            />
          )}
        </div>
      </section>

      {panel && room && (
        <RoomPanel
          ref={side}
          panel={panel}
          room={room}
          me={me.username}
          onPanel={setPanel}
          onClose={() => setPanel(null)}
          onJump={(id) => {
            if (!isWide()) setPanel(null);
            void jump(id);
          }}
          onPerson={setPerson}
          searched={searched}
          onSearch={setSearched}
        />
      )}
      {person && (
        <ProfileCard
          username={person}
          room={room}
          onClose={() => setPerson(null)}
        />
      )}
      {deleting && (
        <DeleteDialog
          message={deleting}
          forAll={
            deleting.sender === me.username || runsOver(room, deleting.sender)
          }
          alone={notes}
          onClose={() => setDeleting(null)}
          onDelete={(message, forAll) => void removeMessage(message, forAll)}
        />
      )}
      {forwarding && (
        <ForwardDialog
          message={forwarding}
          onClose={() => setForwarding(null)}
        />
      )}
      {people && listed && (
        <PeopleDialog
          title={PEOPLE_TITLES[people.of]}
          groups={
            people.of === 'votes'
              ? (listed.poll?.options ?? []).map(({ text, users }) => ({
                  title: text,
                  usernames: users,
                }))
              : people.of === 'answers'
                ? [
                    {
                      title: 'Coming',
                      usernames: listed.event?.answers.going ?? [],
                    },
                    {
                      title: 'Maybe',
                      usernames: listed.event?.answers.maybe ?? [],
                    },
                    {
                      title: 'Cannot come',
                      usernames: listed.event?.answers.no ?? [],
                    },
                  ]
                : [
                    ...listed.reactions.map(({ emoji, users }) => ({
                      title: emoji,
                      usernames: users,
                    })),
                    {
                      title: 'Seen by',
                      usernames: seenBy(listed, r.readers).filter(
                        (username) => username !== me.username,
                      ),
                    },
                  ]
          }
          empty={
            people.of === 'votes'
              ? `Nobody has voted on “${plainText(listed.content)}” yet.`
              : people.of === 'answers'
                ? 'Nobody has answered yet.'
                : 'Nobody else has seen this message or reacted to it yet.'
          }
          members={room?.members ?? []}
          onPerson={setPerson}
          onClose={() => setPeople(null)}
        />
      )}
      {viewing && (
        <PictureViewer
          pictures={pictures}
          id={viewing}
          onLook={setViewing}
          onClose={stopViewing}
        />
      )}
      {opening && (
        <OnceViewer
          message={opening}
          onLook={() => {
            const all = new Set(looked).add(opening._id);
            rememberLooked(all);
            setLooked(all);
          }}
          onClose={() => setOpening(null)}
        />
      )}
      {sticker && (
        <StickerDialog
          message={sticker}
          mayWrite={!muted && !readOnly}
          onSend={(chosen) => {
            chat.send({ room: name, content: '', sticker: chosen });
            void goToNewest();
          }}
          onClose={() => setSticker(null)}
        />
      )}
      {menu && room && (
        <ChatMenu
          title="Chat menu"
          room={room}
          at={menu}
          shift={250}
          onClose={() => setMenu(null)}
          onOpen={setDialog}
        >
          {canCall &&
            CALL_KINDS.map(([Icon, text, video]) => (
              <MenuItem key={text} Icon={Icon} onClick={() => startCall(video)}>
                {text}
              </MenuItem>
            ))}
          {(
            [
              [Info, direct ? 'Contact info' : 'Group info', 'about'],
              [Search, 'Search', 'search'],
              [ImageIcon, 'Media, links and docs', 'shared'],
              [Star, 'Starred messages', 'starred'],
              [Pin, 'Pinned messages', 'pins'],
            ] as const
          ).map(([Icon, text, part]) => (
            <MenuItem key={part} Icon={Icon} onClick={() => setPanel(part)}>
              {text}
            </MenuItem>
          ))}
          <MenuItem Icon={CalendarSearch} onClick={() => setPickingDay(true)}>
            Go to a day
          </MenuItem>
          <MenuItem Icon={FileDown} onClick={() => void saveAll()}>
            Save as a text file
          </MenuItem>
        </ChatMenu>
      )}
      {pickingDay && room && (
        <GoToDay
          since={
            messages[0] && !r.hasMore ? messages[0].createdAt : room.createdAt
          }
          onClose={() => setPickingDay(false)}
          onGo={(day, begin) => void goToDay(day, begin)}
        />
      )}
      {room && (
        <ChatDialogs
          open={dialog}
          room={room}
          onClose={() => setDialog(null)}
        />
      )}
      {reminding && (
        <RemindDialog message={reminding} onClose={() => setReminding(null)} />
      )}
      {reporting && room && (
        <ReportDialog
          message={reporting}
          room={room}
          onClose={() => setReporting(null)}
        />
      )}
    </div>
  );
}

/** Takes the place of the message box when nothing can be sent. */
function CannotWrite({ person }: { person: User }) {
  const block = useBlock();
  const gone = person.username === GONE;
  return (
    <div className="closed-box flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
      <p>
        {gone
          ? 'This person deleted their account. You can still read the messages.'
          : `You blocked ${person.name}.`}
      </p>
      {!gone && (
        <button
          className="button-quiet"
          onClick={() => void block(person, false)}
        >
          Unblock
        </button>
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
          className={`skeleton h-11 rounded-2xl ${i % 3 === 2 ? 'ml-auto' : ''}`}
          style={{ width: `${width}%` }}
        />
      ))}
    </div>
  );
}

/** "You, Ann, Bob and 3 others" under the name of a group. */
function listFirst(members: Member[], me: string) {
  const others = members.filter(({ user }) => user.username !== me);
  return listNames(['You', ...others.map(({ user }) => user.name)]);
}

/** Full, closed to you, or not there at all. */
function NoRoom({
  name,
  title,
  problem,
  onRetry,
}: {
  name: string;
  /** Empty when it is not in your list. */
  title: string;
  problem: Problem;
  onRetry: () => void;
}) {
  const { call } = useChat();
  const [refused, setRefused] = useState('');
  const [busy, setBusy] = useState(false);
  const missing = problem.status === 404;
  const join = async () => {
    setBusy(true);
    try {
      await call(`/rooms/${name}/join`, { method: 'POST' });
      onRetry();
    } catch (error) {
      setRefused((error as Error).message);
      setBusy(false);
    }
  };
  if (isDirect(name)) {
    return (
      <div className="m-auto flex h-full max-w-md flex-col items-start justify-center p-6">
        <h2 className="text-3xl font-bold">
          {missing ? 'Chat not found' : 'This did not work'}
        </h2>
        <p className="text-soft mt-2" role="alert">
          {missing
            ? 'It was deleted, or it belongs to other people.'
            : sentence(problem.message)}
        </p>
        <Link to="/" className="button mt-6">
          Your chats
        </Link>
      </div>
    );
  }
  return (
    <div className="m-auto flex h-full max-w-md flex-col items-start justify-center p-6">
      <RoomTile room={{ name, icon: '' }} size={64} />
      <h2 className="mt-4 text-3xl font-bold">
        {missing ? 'Group not found' : title || 'You are not in this group'}
      </h2>
      <p className="text-soft mt-2" role="alert">
        {missing
          ? 'It was deleted, or it is private. To join a private group, ask an admin for an invitation.'
          : refused
            ? sentence(refused)
            : 'Join the group to read and write here.'}
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        {!missing && (
          <button
            className="button"
            disabled={busy}
            onClick={() => void join()}
          >
            {refused ? 'Try again' : 'Join the group'}
          </button>
        )}
        <Link to="/discover" className="button-quiet">
          Find public groups
        </Link>
        <Link to="/" replace className="button-quiet md:hidden">
          Your chats
        </Link>
      </div>
    </div>
  );
}
