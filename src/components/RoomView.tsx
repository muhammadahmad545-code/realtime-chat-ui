import {
  ArrowDown,
  CalendarSearch,
  FileDown,
  ImageIcon,
  Info,
  Pin,
  Search,
  Star,
} from 'lucide-react';
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CALL_KINDS, canCallIn } from '../lib/callKinds';
import { useCalls } from '../lib/calls';
import { useChat } from '../lib/chat';
import { saveChat } from '../lib/chatFile';
import { usualBackdrop } from '../lib/choices';
import { dayName, untilTime } from '../lib/dates';
import { lookedAt, rememberLooked } from '../lib/looked';
import {
  canEdit,
  celebrates,
  GONE,
  isDirect,
  isGone,
  isNewSince,
  isOwnNotes,
  listNames,
  mayWrite,
  newestOf,
  preview,
  runsOver,
  seenBy,
  sentence,
  titleOf,
  toDays,
  toQuote,
  type Gone,
} from '../lib/messages';
import { stillAt } from '../lib/stillAt';
import type { Message, PanelName, User } from '../lib/types';
import { useUi } from '../lib/ui';
import { useCloseOutside } from '../lib/useCloseOutside';
import { panelIsBeside } from '../lib/useMedia';
import { useMessageActions } from '../lib/useMessageActions';
import { NOT_LOADED, useMessageScroll } from '../lib/useMessageScroll';
import { useMinute } from '../lib/useMinute';
import { mineOf } from '../lib/useNotify';
import { useRoom } from '../lib/useRoom';
import { useSteady } from '../lib/useSteady';
import CannotWrite from './CannotWrite';
import Celebration from './Celebration';
import ChatDialogs, { type ChatDialog } from './ChatDialogs';
import ChatMenu from './ChatMenu';
import ChatStart from './ChatStart';
import { NextEvent } from './ComingUp';
import Composer from './Composer';
import GoToDay from './GoToDay';
import { MenuItem } from './Menu';
import MessageDialogs, { type Asked } from './MessageDialogs';
import MessageItem from './MessageItem';
import type { MessageActions } from './MessageMenu';
import NoRoom from './NoRoom';
import OutgoingItem from './OutgoingItem';
import PictureViewer from './PictureViewer';
import ProfileCard from './ProfileCard';
import RoomHeader from './RoomHeader';
import RoomPanel from './RoomPanel';
import { LoadingMessages } from './States';
import TypingLine from './TypingLine';

const CELEBRATION_MS = 4000;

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
  const { attempt, toast } = useUi();
  const navigate = useNavigate();
  const stick = useRef(true);
  const r = useRoom(name, stick);
  const { room, messages, hasNewer, markSeen, loadOlder } = r;
  const {
    scroller,
    content,
    onScroll,
    atBottom,
    missed,
    found,
    goToNewest,
    goToDay,
    jump,
  } = useMessageScroll(name, r, stick);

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
  const [chosenReply, setReplyTo] = useState<Message | null>(null);
  const [chosenEdit, setEditing] = useState<Message | null>(null);
  /** What is open about one message. */
  const [chosenAsk, setAsked] = useState<Asked | null>(null);
  const ask = (what: Asked['what']) => (message: Message) =>
    setAsked({ what, message });
  /** Id of the message whose picture fills the screen. */
  const [viewing, setViewing] = useState('');
  const [looked, setLooked] = useState(lookedAt);
  /** Where the button of the three dots is, when its menu is open. */
  const [menu, setMenu] = useState<DOMRect | null>(null);
  const [dialog, setDialog] = useState<ChatDialog | null>(null);
  const { engine } = useCalls();
  const [pickingDay, setPickingDay] = useState(false);
  const pictures = useMemo(
    () => messages.filter((message) => message.image),
    [messages],
  );
  const [party, setParty] = useState('');
  const [person, setPerson] = useState<string | null>(null);
  /** Kept while the panel is closed, to look at the next result. */
  const [searched, setSearched] = useState('');
  const header = useRef<HTMLElement>(null);
  const side = useRef<HTMLElement>(null);
  /** The buttons in the header switch between the parts of the panel. */
  const [panelParts] = useState(() => [side, header]);

  const stopViewing = useCallback(() => setViewing(''), []);
  // As they are now. You cannot answer or change what was deleted in the meantime.
  const replyTo = newestOf(messages, chosenReply);
  const editing = newestOf(messages, chosenEdit);
  const askedNow =
    chosenAsk && messages.find(({ _id }) => _id === chosenAsk.message._id);
  const asked =
    askedNow?.deleted && !chosenAsk?.message.deleted ? null : chosenAsk;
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
  const waiting = outbox.filter(
    (item) => item.room === name && !saved.has(item.clientId),
  );
  const myLast = messages.findLast((m) => m.sender === me.username);
  /** The first message you had not read when you came in. */
  const firstNew =
    r.readBefore &&
    messages.find((m) => isNewSince(m, r.readBefore!, me.username))?._id;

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

  // "Seen" only counts when the messages are really on screen.
  useEffect(() => {
    const check = () => {
      const looking =
        // On a small screen the panel is on top of the messages.
        (!panel || panelIsBeside()) &&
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

  const { drop, ...onServer } = useMessageActions(
    name,
    r.update,
    () => void goToNewest(),
  );
  // The rows keep the same functions, so typing or a new message does not redraw them all.
  const actions = useSteady<MessageActions>({
    ...onServer,
    reply: (message) => {
      setEditing(null);
      setReplyTo(message);
    },
    edit: (message) => {
      setReplyTo(null);
      setEditing(message);
    },
    remove: ask('remove'),
    report: ask('report'),
    forward: ask('forward'),
    remind: ask('remind'),
    sticker: ask('sticker'),
    once: ask('once'),
    info: ask('info'),
    votes: ask('votes'),
    answers: ask('answers'),
    picture: ({ _id }) => setViewing(_id),
    call: (video) => startCall(video),
    jump: (id) => void jump(id),
    profile: setPerson,
  });

  // A notification or a search result leads to one message.
  useEffect(() => {
    const id = state?.jump ?? linked;
    if (!r.loaded || !id || !stillAt(`/chat/${name}`)) return;
    // Only this once, not again after reloading the page.
    navigate('.', { replace: true, state: { ...state, jump: null } });
    actions.jump(id);
  }, [r.loaded, state, linked, name, navigate, actions]);

  useCloseOutside(!!panel, panelParts, () => setPanel(null));

  const personOf = (username: string): User => {
    const member = room?.members.find((m) => m.user.username === username);
    if (member) return member.user;
    // Someone who has left the group since. Their messages still say who they are.
    const wrote = messages.findLast((m) => m.sender === username);
    const { name = username, avatar = null } = wrote ?? {};
    return { username, name, avatar, status: '' };
  };
  const typing = r.typing.map((username) => personOf(username).name);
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
        <RoomHeader
          ref={header}
          name={name}
          room={room}
          known={known}
          me={me.username}
          panel={panel}
          canCall={canCall}
          came={!!state?.came}
          onBack={() => navigate(state?.pushed ? -2 : -1)}
          onPanel={toggle}
          onCall={startCall}
          onMenu={setMenu}
        />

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
                  !r.loaded && <LoadingMessages />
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
                  <ChatStart
                    name={name}
                    known={known}
                    title={title}
                    notes={notes}
                    empty={!messages.length && !waiting.length}
                  />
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
                                      : `Seen by ${listNames(seen.map((username) => personOf(username).name))}`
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

          <TypingLine names={typing} keepHours={room?.keepHours ?? 0} />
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
            if (!panelIsBeside()) setPanel(null);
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
      {viewing && (
        <PictureViewer
          pictures={pictures}
          id={viewing}
          onLook={setViewing}
          onClose={stopViewing}
        />
      )}
      {asked && (
        <MessageDialogs
          asked={asked}
          now={askedNow ?? asked.message}
          room={room}
          readers={r.readers}
          personOf={personOf}
          mayAnswer={!muted && !readOnly}
          onClose={() => setAsked(null)}
          onDelete={(message, forAll) => void drop(message, forAll)}
          onPerson={setPerson}
          onLook={() => {
            const all = new Set(looked).add(asked.message._id);
            rememberLooked(all);
            setLooked(all);
          }}
          onSticker={(sticker) => {
            chat.send({ room: name, content: '', sticker });
            void goToNewest();
          }}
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
    </div>
  );
}
