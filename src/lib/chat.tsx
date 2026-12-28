import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { io, type Socket } from 'socket.io-client';
import { API_URL, ApiError, request } from './api';
import { showNotification } from './desktop-notifications';
import { keepOutbox, keptFor } from './kept';
import {
  isDirect,
  isNews,
  keptFirst,
  plainText,
  preview,
  titleOf,
  type Gone,
} from './messages';
import {
  clearNotifications,
  pushWorks,
  syncPush,
  tagOf,
  type PushSettings,
} from './push';
import { useSession, type Session } from './session';
import { isPaused, type QuietHours } from './quiet';
import { chime, whoosh } from './sound';
import type {
  LaterMessage,
  Membership,
  Message,
  Notice,
  OutgoingMessage,
  PersonStatuses,
  Picture,
  Profile,
  Reminder,
  RoomInfo,
  RoomSummary,
  User,
  Voice,
} from './types';
import { withProfile } from './statuses';
import { useUi } from './ui';
import { TOO_SLOW, upload } from './upload';

export type RemovedReason = 'left' | 'removed' | 'banned' | 'deleted';

export interface ChatContext {
  me: Profile;
  socket: Socket;
  connected: boolean;
  /** Goes up on every (re)connect, so rooms know when to join again. */
  connection: number;
  rooms: RoomSummary[] | null;
  /** Chats you deleted from your list. A search still finds them. */
  offList: RoomSummary[];
  roomsError: string;
  activity: { items: Notice[]; unread: number } | null;
  /** Why there is no activity to show. */
  activityError: string;
  outbox: OutgoingMessage[];
  drafts: Map<string, string>;
  /** Files that are not sent yet, by chat. */
  attached: Map<string, Attachment>;
  /** Changes them. A picture can be ready after its chat was closed. */
  attach: (room: string, files: Attachment) => void;
  /** The chats that have such files. */
  withFiles: Set<string>;
  /** Ids of the messages you starred. */
  saved: Set<string>;
  /** Your messages that are sent later, soonest first. */
  later: LaterMessage[];
  /** Messages you want to be told about again, soonest first. */
  reminders: Reminder[];
  /** What you and the people you write with show for a day. Your own come first. */
  statuses: PersonStatuses[];
  loadStatuses: () => Promise<void>;
  /** No notifications until then. */
  pausedUntil: string | null;
  /** The same hours of every day without notifications. */
  quietHours: QuietHours | null;
  setQuietHours: (hours: QuietHours | null) => void;
  setPausedUntil: (until: string | null) => void;
  /** Changes in forms that are not saved yet, see useDraft. */
  forms: Map<string, object>;
  /** What you looked for in the list of chats, to go on with it. */
  search: Map<string, object>;
  /** The conversation that was open last, to come back to. */
  lastChat: string;
  setLastChat: (room: string) => void;
  call: Call;
  loadRooms: () => void;
  loadActivity: () => void;
  markRead: (room: string) => void;
  /** Shows your own choice for a chat at once. */
  choose: (room: string, change: Partial<Membership>) => void;
  /** Those choices, for chats that are not on your list because nobody wrote yet. */
  chosen: Record<string, Partial<Membership>>;
  /** Hears about each message of yours that the server has saved. */
  onSaved: (listener: (message: Message) => void) => () => void;
  /** The room whose newest messages are on screen right now, so they do not count as unread. */
  setReading: (room: string | null) => void;
  send: (message: NewMessage) => void;
  retry: (clientId: string) => void;
  discard: (clientId: string) => void;
}
export type Call = <T = void>(
  path: string,
  options?: { method?: string; body?: object; signal?: AbortSignal },
) => Promise<T>;
export interface Attachment {
  pictures?: Picture[];
  voice?: Voice;
  documents?: File[];
  /** The picture can be looked at once. */
  once?: boolean;
}
/** Without what is only known once it is on its way. */
export type NewMessage = Omit<
  OutgoingMessage,
  | 'clientId'
  | 'createdAt'
  | 'uploadId'
  | 'progress'
  | 'error'
  | 'offline'
  | 'sent'
>;

const Context = createContext<ChatContext | null>(null);
const SEND_TIMEOUT_MS = 30_000;
/** A connection that breaks this often in the middle of a file will not get it there. */
const UPLOAD_TRIES = 3;
/** The server allows ten messages in ten seconds. */
const TOO_FAST_WAIT_MS = 2500;
const TOO_FAST_TRIES = 24;
const TRY_AGAIN_MS = 5000;
const RECONNECT_MS = 5000;
/** Time for another tab, where the message is on screen, to say that it was read. */
const NOTIFY_AFTER_MS = 700;
const WAITING = 'It will be sent when you are back online.';
const REMOVED: Record<RemovedReason, string> = {
  left: '',
  removed: 'You were removed from',
  banned: 'You were banned from',
  deleted: 'The owner deleted',
};

/** Someone's new name or picture in the conversation with them. */
export const withPerson = <T extends { person: User | null }>(
  room: T,
  user: User,
): T =>
  room.person?.username === user.username
    ? {
        ...room,
        // In your notes to yourself the server adds this to your name.
        person: room.person.name.endsWith(YOU)
          ? { ...user, name: user.name + YOU }
          : user,
      }
    : room;
const YOU = ' (you)';

/** The live connection and everything the pages share. */
export function ChatProvider({
  session,
  children,
}: {
  session: Session;
  children: ReactNode;
}) {
  const { sessionEnded, setUser } = useSession();
  const { toast } = useUi();
  // The router makes a new function for every page, and the connection must outlive pages.
  const navigateNow = useNavigate();
  const navigateRef = useRef(navigateNow);
  useEffect(() => {
    navigateRef.current = navigateNow;
  }, [navigateNow]);
  const { token, user: me } = session;
  const [connected, setConnected] = useState(false);
  const [connection, setConnection] = useState(0);
  const [rooms, setRooms] = useState<RoomSummary[] | null>(null);
  const [offList, setOffList] = useState<RoomSummary[]>([]);
  const [roomsError, setRoomsError] = useState('');
  const [activity, setActivity] = useState<ChatContext['activity']>(null);
  const [activityError, setActivityError] = useState('');
  const [kept] = useState(() => keptFor(me.username));
  const { drafts, attached, forms, search } = kept;
  const [withFiles, setWithFiles] = useState(() => new Set(attached.keys()));
  const attach = useCallback(
    (room: string, files: Attachment) => {
      const any =
        files.pictures?.length || files.documents?.length || files.voice;
      if (any) attached.set(room, files);
      else attached.delete(room);
      setWithFiles(new Set(attached.keys()));
    },
    [attached],
  );
  const [outbox, setOutbox] = useState<OutgoingMessage[]>(() =>
    // What was still waiting when the last sign-in ended goes out now.
    kept.outbox
      .filter((item) => !item.sent)
      .map((item) => ({ ...item, error: WAITING, offline: true })),
  );
  /** Copies of what still has to go out, first written first. */
  const toSend = useRef(outbox);
  /** Files on their way, so that they can be stopped. */
  const uploads = useRef(new Map<string, AbortController>());
  /** How often each of them broke off. */
  const cuts = useRef(new Map<string, number>());
  const [saved, setSaved] = useState<Set<string>>(() => new Set());
  const [later, setLater] = useState<LaterMessage[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [statuses, setStatuses] = useState<PersonStatuses[]>([]);
  const [pausedUntil, showPause] = useState<string | null>(null);
  /** Goes up with each change, so an answer from before it does not undo it. */
  const pauses = useRef(0);
  const setPausedUntil = useCallback((until: string | null) => {
    pauses.current += 1;
    showPause(until);
  }, []);
  const pausedNow = useRef(pausedUntil);
  useEffect(() => {
    pausedNow.current = pausedUntil;
  }, [pausedUntil]);
  const [quietHours, showHours] = useState<QuietHours | null>(null);
  const hours = useRef(0);
  const setQuietHours = useCallback((next: QuietHours | null) => {
    hours.current += 1;
    showHours(next);
  }, []);
  const hoursNow = useRef(quietHours);
  useEffect(() => {
    hoursNow.current = quietHours;
  }, [quietHours]);
  const [lastChat, setLastChat] = useState('');
  const reading = useRef<string | null>(null);
  /** All of them, also those that are not on the list. */
  const roomsNow = useRef(rooms);
  const isListed = useRef((name: string) => !!name);
  useEffect(() => {
    roomsNow.current = rooms && [...rooms, ...offList];
    isListed.current = (name) => !!rooms?.some((r) => r.name === name);
  }, [rooms, offList]);
  const [socket] = useState(() =>
    io(API_URL, { auth: { token }, autoConnect: false }),
  );

  const call: Call = useCallback(
    async (path, options) => {
      try {
        return await request(path, { ...options, token });
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          sessionEnded(token);
        }
        throw error;
      }
    },
    [token, sessionEnded],
  );

  /** Goes up when something about the rooms arrives live, and with every request. */
  const heard = useRef(0);
  const asked = useRef(0);
  const loadRooms = useCallback(() => {
    const load = async (triesLeft: number) => {
      const mine = ++asked.current;
      const before = heard.current;
      try {
        const [list, off] = await Promise.all([
          call<RoomSummary[]>('/rooms'),
          call<RoomSummary[]>('/rooms?off=true').catch(() => []),
        ]);
        // A newer request is on its way.
        if (mine !== asked.current) return;
        // The list was made before what arrived in the meantime, so it is out of date.
        if (before !== heard.current && triesLeft) return load(triesLeft - 1);
        setRooms(list);
        setOffList(off);
        setRoomsError('');
      } catch (error) {
        if (mine === asked.current) setRoomsError((error as Error).message);
      }
    };
    void load(3);
  }, [call]);

  const loadActivity = useCallback(() => {
    call<NonNullable<ChatContext['activity']>>('/notifications')
      .then((next) => {
        setActivity(next);
        setActivityError('');
      })
      .catch((error: Error) => setActivityError(error.message));
  }, [call]);

  const loadLater = useCallback(() => {
    call<LaterMessage[]>('/later')
      .then(setLater)
      .catch(() => {});
  }, [call]);

  const loadReminders = useCallback(() => {
    call<Reminder[]>('/reminders')
      .then(setReminders)
      .catch(() => {});
  }, [call]);

  const statusAsked = useRef(0);
  const loadStatuses = useCallback(async () => {
    const mine = ++statusAsked.current;
    const next = await call<PersonStatuses[]>('/statuses').catch(() => null);
    // Looking at several makes several requests, and only the last one is right.
    if (next && mine === statusAsked.current) setStatuses(next);
  }, [call]);

  const markRead = useCallback((name: string) => {
    void clearNotifications(name);
    heard.current++;
    setRooms((list) =>
      list?.some((r) => r.name === name && (r.unread || r.marked))
        ? list.map((room) =>
            room.name === name
              ? { ...room, unread: 0, mentions: 0, marked: false }
              : room,
          )
        : list,
    );
  }, []);

  const patchRoom = useCallback(
    (name: string, change: Partial<RoomSummary>) => {
      heard.current++;
      setRooms(
        (list) =>
          list?.map((room) =>
            room.name === name ? { ...room, ...change } : room,
          ) ?? null,
      );
    },
    [],
  );
  const dropOutbox = useCallback((room: string) => {
    for (const item of toSend.current) {
      if (item.room === room) uploads.current.get(item.clientId)?.abort();
    }
    toSend.current = toSend.current.filter((item) => item.room !== room);
    setOutbox((list) => list.filter((item) => item.room !== room));
  }, []);
  const [chosen, setChosen] = useState<ChatContext['chosen']>({});
  const choose = useCallback(
    (name: string, change: Partial<Membership>) => {
      setChosen((all) => ({ ...all, [name]: { ...all[name], ...change } }));
      patchRoom(name, change);
    },
    [patchRoom],
  );

  useEffect(() => {
    const me = session.user.username;
    const go = (url: string) => navigateRef.current(url);
    /** The server knows that this page is hidden, and tells the browser instead. */
    let away = false;
    /** What it was told last. The answer may come after the page is back again. */
    let told = false;
    const tellAway = async () => {
      const hidden = document.hidden && pushWorks();
      if (hidden === told || !socket.connected) return;
      told = hidden;
      away = false;
      // A phone may stop this page at any moment, so nothing else comes first.
      const answer = (await socket.emitWithAck('away', { on: hidden })) as {
        ok: boolean;
      };
      if (told) away = answer.ok;
    };
    let reload = 0;
    let reconnect = 0;
    const isPausedNow = () => isPaused(pausedNow.current, hoursNow.current);
    /** Notifications that wait a moment, with the room they are about. */
    const soon = new Map<number, string>();
    const notifySoon = (room: string, show: () => void, mention = false) => {
      // The browser shows it already, or will not: that was decided when it came in.
      if (away) return;
      const timer = window.setTimeout(() => {
        soon.delete(timer);
        if (reading.current === room || isPausedNow()) return;
        const about = roomsNow.current?.find((r) => r.name === room);
        chime(mention, about?.sound);
        show();
      }, NOTIFY_AFTER_MS);
      soon.set(timer, room);
    };

    // Loading before this could miss what happens in between. "Connected" waits for it too:
    // on a slow device an open chat would otherwise load twice.
    socket.on('ready', () => {
      setConnected(true);
      setConnection((n) => n + 1);
      loadRooms();
      loadActivity();
      loadLater();
      loadReminders();
      void loadStatuses();
      const before = pauses.current;
      const hoursBefore = hours.current;
      call<PushSettings>('/push')
        .then((settings) => {
          if (pauses.current === before) setPausedUntil(settings.pausedUntil);
          if (hours.current === hoursBefore) {
            setQuietHours(settings.quietHours);
          }
          return syncPush(call, settings);
        })
        .then(tellAway)
        .catch(() => {});
      call<string[]>('/saved/ids')
        .then((ids) => setSaved(new Set(ids)))
        .catch(() => {});
      // It may have been changed on another device in the meantime.
      call<Profile>('/auth/me')
        .then((user) => setUser(user, token))
        .catch(() => {});
    });
    socket.on('disconnect', (reason) => {
      away = told = false;
      setConnected(false);
      // The server ends a connection when the sign-in runs out. Trying again gives the reason.
      if (reason === 'io server disconnect') socket.connect();
    });
    socket.on('connect_error', (error) => {
      if (error.message === 'unauthorized') return sessionEnded(token);
      if (socket.connected) return;
      const problem =
        error.message === 'too many connections'
          ? 'The chat is open in too many places at once. Close some of them.'
          : 'Cannot reach the server. Trying again…';
      setRoomsError(problem);
      setActivityError(problem);
      // After an answer from the server, it does not try again by itself.
      if (!socket.active) {
        clearTimeout(reconnect);
        reconnect = window.setTimeout(() => socket.connect(), RECONNECT_MS);
      }
    });

    // Several changes at the same moment need only one request.
    const loadSoon = () => {
      clearTimeout(reload);
      reload = window.setTimeout(loadRooms, 80);
    };
    socket.on('rooms', loadSoon);
    socket.on('messages:changed', loadSoon);
    socket.on('messages:gone', ({ room, upTo }: Gone) => {
      loadSoon();
      // You deleted the chat, with what was still waiting in it.
      if (upTo) dropOutbox(room);
    });
    socket.on('later', ({ problem }: { problem?: string }) => {
      loadLater();
      if (problem) toast(`A scheduled message was not sent. ${problem}`, true);
    });
    socket.on('reminders', loadReminders);
    socket.on('statuses', () => void loadStatuses());
    socket.on('pause', (now: Pick<PushSettings, 'pausedUntil'>) =>
      setPausedUntil(now.pausedUntil),
    );
    socket.on('quiet', (now: Pick<PushSettings, 'quietHours'>) =>
      setQuietHours(now.quietHours),
    );
    for (const event of ['room', 'message:update', 'room:update', 'online']) {
      socket.on(event, () => heard.current++);
    }
    socket.on(
      'room',
      ({ name, lastMessage }: { name: string; lastMessage: Message }) => {
        const room = roomsNow.current?.find((r) => r.name === name);
        // The first message of a conversation, or the first since it left the list.
        if (!room || !isListed.current(name)) loadSoon();
        const isNew =
          lastMessage.sender !== me &&
          reading.current !== name &&
          isNews(lastMessage);
        const names = lastMessage.mentions.includes(me) || lastMessage.everyone;
        setRooms((list) => {
          const old = list?.find((r) => r.name === name);
          if (!list || !old) return list;
          return keptFirst([
            {
              ...old,
              lastMessage,
              unread: old.unread + (isNew ? 1 : 0),
              mentions: old.mentions + (isNew && names ? 1 : 0),
            },
            ...list.filter((r) => r !== old),
          ]);
        });
        const quiet = room?.archived || (room?.notify ?? 'all') !== 'all';
        if (isNew && !quiet) {
          const show = () =>
            showNotification(
              isDirect(name)
                ? lastMessage.name
                : `${lastMessage.name} in ${room ? titleOf(room) : name}`,
              preview(lastMessage),
              tagOf(name),
              `/chat/${name}?message=${lastMessage._id}`,
              go,
            );
          notifySoon(name, show, names || lastMessage.replyTo?.sender === me);
        }
      },
    );
    socket.on('message:update', (message: Message) => {
      // It may have been one that still counted as unread.
      if (
        message.deleted &&
        roomsNow.current?.find((r) => r.name === message.room)?.unread
      ) {
        loadSoon();
      }
      setRooms(
        (list) =>
          list?.map((room) =>
            room.lastMessage?._id === message._id
              ? { ...room, lastMessage: message }
              : room,
          ) ?? null,
      );
    });
    socket.on('room:update', (info: Partial<RoomInfo> & { name: string }) =>
      patchRoom(info.name, info),
    );
    socket.on('online', ({ room, count }: { room: string; count: number }) =>
      patchRoom(room, { online: count }),
    );
    socket.on('saved', (event: { id: string; saved: boolean }) =>
      setSaved((old) => {
        const next = new Set(old);
        if (event.saved) next.add(event.id);
        else next.delete(event.id);
        return next;
      }),
    );
    socket.on('read', ({ room }: { room: string }) => {
      markRead(room);
      for (const [timer, about] of soon) {
        if (about !== room) continue;
        clearTimeout(timer);
        soon.delete(timer);
      }
    });
    socket.on(
      'removed',
      ({ room, reason }: { room: string; reason: RemovedReason }) => {
        const group = roomsNow.current?.find((r) => r.name === room);
        const others = (list: RoomSummary[]) =>
          list.filter((r) => r.name !== room);
        setRooms((list) => list && others(list));
        setOffList(others);
        loadActivity();
        loadReminders();
        // They can never be sent, and nobody would find them again.
        dropOutbox(room);
        // A conversation only goes away when it is empty.
        if (REMOVED[reason] && !isDirect(room)) {
          toast(`${REMOVED[reason]} ${group ? titleOf(group) : room}`);
        }
      },
    );

    socket.on('notification', (notice: Notice) => {
      setActivity((old) => ({
        items: [notice, ...(old?.items ?? [])],
        unread: (old?.unread ?? 0) + 1,
      }));
      const { type, room, from, messageId } = notice;
      const title = notice.title || room;
      const url =
        type === 'invite' || !messageId
          ? '/activity'
          : `/chat/${room}?message=${messageId}`;
      if (type === 'reminder' || type === 'event') {
        // Also when this chat is on screen: it is not about a new message.
        const text = plainText(notice.text);
        toast(type === 'reminder' ? `Your reminder: ${text}` : text);
        if (!away && (type === 'reminder' || !isPausedNow())) {
          const what = type === 'reminder' ? 'Your reminder' : 'Event';
          showNotification(what, text, `notice-${notice._id}`, url, go);
        }
        return;
      }
      const loud = roomsNow.current?.find((r) => r.name === room)?.notify;
      // With "all" the message itself was already shown.
      if (loud === 'all' && type !== 'report') return;
      if (reading.current === room) return;
      const show = () =>
        showNotification(
          type === 'invite'
            ? `${from.name} invites you to ${title}`
            : type === 'report'
              ? `${from.name} reported a message in ${title}`
              : isDirect(room)
                ? from.name
                : `${from.name} in ${title}`,
          notice.text,
          `notice-${notice._id}`,
          url,
          go,
        );
      notifySoon(room, show, type === 'mention' || type === 'reply');
    });
    // The board changes by itself; this is for someone who looks at something else.
    socket.on(
      'game',
      (news: Record<'room' | 'messageId' | 'title' | 'text', string>) => {
        const { room, messageId, title, text } = news;
        notifySoon(room, () => {
          const url = `/chat/${room}?message=${messageId}`;
          toast(`${title}: ${text}`, false, {
            text: 'Open',
            act: () => go(url),
          });
          showNotification(title, text, tagOf(room), url, go);
        });
      },
    );
    socket.on('notifications', loadActivity);
    socket.on('profile', (user: Profile) => {
      // Also reaches your own other tabs and devices.
      if (user.username === me) setUser(user, token);
      setRooms((list) => list?.map((room) => withPerson(room, user)) ?? null);
      setStatuses((all) => withProfile(all, user));
    });
    // Someone pressed a notification that came while the site was closed or hidden.
    const pressed = ({ data }: MessageEvent<{ open?: unknown }>) => {
      if (typeof data?.open === 'string') go(data.open);
    };
    navigator.serviceWorker?.addEventListener('message', pressed);
    const seen = () => void tellAway().catch(() => {});
    document.addEventListener('visibilitychange', seen);
    socket.connect();
    return () => {
      navigator.serviceWorker?.removeEventListener('message', pressed);
      document.removeEventListener('visibilitychange', seen);
      clearTimeout(reload);
      clearTimeout(reconnect);
      soon.forEach((_, timer) => clearTimeout(timer));
      socket.off();
      socket.disconnect();
    };
  }, [
    socket,
    token,
    session.user.username,
    setPausedUntil,
    setQuietHours,
    call,
    loadRooms,
    loadActivity,
    loadLater,
    loadReminders,
    loadStatuses,
    markRead,
    patchRoom,
    dropOutbox,
    sessionEnded,
    setUser,
    toast,
  ]);

  const setReading = useCallback((room: string | null) => {
    reading.current = room;
  }, []);

  const listeners = useRef(new Set<(message: Message) => void>());
  const onSaved: ChatContext['onSaved'] = useCallback((listener) => {
    listeners.current.add(listener);
    return () => void listeners.current.delete(listener);
  }, []);

  /** After signing out, nothing more may leave in this person's name. */
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  const change = useCallback(
    (which: (item: OutgoingMessage) => boolean, to: Partial<OutgoingMessage>) =>
      setOutbox((list) => list.map((o) => (which(o) ? { ...o, ...to } : o))),
    [],
  );

  /** Sends one message, with its file. */
  const post = useCallback(
    async (item: OutgoingMessage) => {
      const { clientId, room, content, replyTo } = item;
      const { picture, voice, poll, event } = item;
      const { document, sticker, list, location, contact, about } = item;
      const { game, bill, once } = item;
      const file = picture?.blob ?? voice?.blob ?? document;
      if (file && !item.uploadId) {
        const [path, field] = picture
          ? ['/chat/images', 'image']
          : voice
            ? ['/chat/voice', 'voice']
            : ['/chat/files', 'file'];
        const form = new FormData();
        form.append(field!, file, document?.name ?? 'file');
        const stop = new AbortController();
        uploads.current.set(clientId, stop);
        let progress = 0;
        const tell = (percent: number | undefined) =>
          change((o) => o.clientId === clientId, { progress: percent });
        try {
          const { id } = await upload<{ id: string }>(path!, token, form, {
            signal: stop.signal,
            onProgress: (share) => {
              const percent = Math.floor(share * 100);
              if (percent !== progress) tell((progress = percent));
            },
          });
          item.uploadId = id;
        } catch (error) {
          const broke = error instanceof ApiError && !error.status && progress;
          if (broke && navigator.onLine) {
            const tries = (cuts.current.get(clientId) ?? 0) + 1;
            cuts.current.set(clientId, tries);
            // Trying for ever would hold up everything written after it.
            if (tries >= UPLOAD_TRIES) {
              cuts.current.delete(clientId);
              throw new ApiError(TOO_SLOW, 408);
            }
          }
          if (error instanceof ApiError && error.status === 401) {
            sessionEnded(token);
          }
          throw error;
        } finally {
          uploads.current.delete(clientId);
          tell(undefined);
        }
      }
      const message = await call<Message>('/chat/send', {
        method: 'POST',
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
        body: {
          room,
          content,
          clientId,
          replyTo: replyTo?._id,
          ...(picture && {
            imageId: item.uploadId,
            imageWidth: picture.width,
            imageHeight: picture.height,
          }),
          ...(voice && { voiceId: item.uploadId, voiceSeconds: voice.seconds }),
          ...(document && { fileId: item.uploadId }),
          sticker,
          listItems: list,
          ...location,
          contact: contact?.username,
          game,
          once,
          ...(bill && {
            billAmount: bill.amount,
            billCurrency: bill.currency,
            billPeople: bill.people,
            billPaidBy: bill.paidBy,
          }),
          statusId: about?._id,
          ...(poll && {
            pollOptions: poll.options,
            pollMultiple: poll.multiple,
          }),
          ...(event && {
            eventAt: event.startsAt,
            eventPlace: event.place,
            ...(event.endsAt && {
              eventMinutes: Math.round(
                (Date.parse(event.endsAt) - Date.parse(event.startsAt)) /
                  60_000,
              ),
            }),
          }),
        },
      });
      listeners.current.forEach((listener) => listener(message));
    },
    [call, change, token, sessionEnded],
  );
  /** After writing a lot without a connection, the server asks for some patience. */
  const postSlowly = useCallback(
    async (item: OutgoingMessage) => {
      for (let tries = 1; ; tries++) {
        try {
          return await post(item);
        } catch (error) {
          const tooFast = error instanceof ApiError && error.status === 429;
          if (!tooFast || tries >= TOO_FAST_TRIES || !open.current) throw error;
          await new Promise((done) => setTimeout(done, TOO_FAST_WAIT_MS));
        }
      }
    },
    [post],
  );

  const sending = useRef(new Set<string>());
  const askedAgain = useRef(new Set<string>());
  /**
   * Sends what is waiting in one chat, strictly one after the other: without a connection
   * everything waits, so that a later message never overtakes an earlier one.
   */
  const deliverIn = useCallback(
    async (room: string) => {
      askedAgain.current.add(room);
      if (sending.current.has(room)) return;
      sending.current.add(room);
      const queue = () => toSend.current.filter((o) => o.room === room);
      const changeAll = (to: Partial<OutgoingMessage>) => {
        const waiting = new Set(queue().map((o) => o.clientId));
        change((o) => waiting.has(o.clientId), to);
      };
      while (askedAgain.current.delete(room)) {
        changeAll({ error: undefined, offline: false });
        // After signing out it stays with the things kept for the next sign-in.
        for (let item = queue()[0]; item && open.current; item = queue()[0]) {
          const { clientId, picture, voice } = item;
          const only = (o: OutgoingMessage) => o.clientId === clientId;
          const done = () => {
            toSend.current = toSend.current.filter((o) => !only(o));
          };
          try {
            await postSlowly(item);
            done();
            change(only, { sent: true });
            // The room shows the saved copy, which arrives live or with the history.
            setTimeout(() => {
              setOutbox((list) => list.filter((o) => !only(o)));
              const file = picture ?? voice;
              if (file) URL.revokeObjectURL(file.preview);
            }, 3000);
          } catch (error) {
            // Cancelled while its file was on the way.
            if (!toSend.current.some(only)) continue;
            // 401: the sign-in has ended, and it goes out after the next one.
            if (
              error instanceof ApiError &&
              error.status &&
              error.status !== 401
            ) {
              done();
              // An upload is only kept for an hour; next time, upload it again.
              change(only, { error: error.message });
            } else {
              changeAll({ error: WAITING, offline: true });
              break;
            }
          }
        }
      }
      sending.current.delete(room);
    },
    [change, postSlowly],
  );
  /** Every chat has its own queue: a big file in one does not hold up the others. */
  const deliver = useCallback(
    () =>
      new Set(toSend.current.map((o) => o.room)).forEach(
        (room) => void deliverIn(room),
      ),
    [deliverIn],
  );

  // Closing the page would lose what has not been sent, so the browser asks first.
  const unsent = outbox.some((item) => !item.sent);
  useEffect(() => {
    if (!unsent) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsent]);

  // Send what could not leave while there was no connection.
  useEffect(() => {
    keepOutbox(me.username, outbox);
  }, [outbox, me.username]);
  useEffect(() => {
    if (connection) deliver();
  }, [connection, deliver]);
  // The live connection may not have noticed that the network was away.
  const waiting = outbox.some((item) => item.offline);
  useEffect(() => {
    if (!waiting) return;
    const again = () => deliver();
    const timer = setInterval(() => {
      if (navigator.onLine) again();
    }, TRY_AGAIN_MS);
    window.addEventListener('online', again);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', again);
    };
  }, [waiting, deliver]);

  const send = useCallback(
    (message: NewMessage) => {
      const item: OutgoingMessage = {
        ...message,
        clientId: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
      };
      setOutbox((list) => [...list, item]);
      toSend.current = [...toSend.current, { ...item }];
      deliver();
      whoosh();
    },
    [deliver],
  );

  const retry = useCallback(
    (clientId: string) => {
      const item = outbox.find((o) => o.clientId === clientId);
      if (!item) return;
      if (!toSend.current.some((o) => o.clientId === clientId)) {
        toSend.current = [...toSend.current, { ...item }];
      }
      const only = (o: OutgoingMessage) => o.clientId === clientId;
      change(only, { error: undefined, offline: false });
      deliver();
    },
    [outbox, change, deliver],
  );

  const discard = useCallback((clientId: string) => {
    toSend.current = toSend.current.filter((o) => o.clientId !== clientId);
    uploads.current.get(clientId)?.abort();
    setOutbox((list) => list.filter((o) => o.clientId !== clientId));
  }, []);

  const value = useMemo(
    () => ({
      me,
      socket,
      connected,
      connection,
      rooms,
      offList,
      roomsError,
      activity,
      activityError,
      outbox,
      drafts,
      attached,
      attach,
      withFiles,
      saved,
      later,
      reminders,
      statuses,
      loadStatuses,
      pausedUntil,
      quietHours,
      setQuietHours,
      setPausedUntil,
      forms,
      search,
      lastChat,
      setLastChat,
      call,
      loadRooms,
      loadActivity,
      markRead,
      choose,
      chosen,
      onSaved,
      setReading,
      send,
      retry,
      discard,
    }),
    [
      me,
      socket,
      connected,
      connection,
      rooms,
      offList,
      roomsError,
      activity,
      activityError,
      outbox,
      drafts,
      attached,
      attach,
      withFiles,
      saved,
      later,
      reminders,
      statuses,
      loadStatuses,
      pausedUntil,
      quietHours,
      setQuietHours,
      setPausedUntil,
      forms,
      search,
      lastChat,
      setLastChat,
      call,
      loadRooms,
      loadActivity,
      markRead,
      choose,
      chosen,
      onSaved,
      setReading,
      send,
      retry,
      discard,
    ],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useChat() {
  const context = useContext(Context);
  if (!context) throw new Error('ChatProvider is missing');
  return context;
}
