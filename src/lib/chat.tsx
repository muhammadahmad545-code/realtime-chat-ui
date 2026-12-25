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
import { isDirect, keptFirst, plainText, preview } from './messages';
import {
  clearNotifications,
  pushWorks,
  syncPush,
  tagOf,
  type PushSettings,
} from './push';
import { useSession, type Session } from './session';
import type {
  LaterMessage,
  Message,
  NewEvent,
  NewPoll,
  Notice,
  OutgoingMessage,
  Picture,
  Profile,
  Quote,
  Reminder,
  RoomInfo,
  RoomSummary,
  User,
  Voice,
} from './types';
import { useUi } from './ui';

export type RemovedReason = 'left' | 'removed' | 'banned' | 'deleted';

interface ChatContext {
  me: Profile;
  socket: Socket;
  connected: boolean;
  /** Goes up on every (re)connect, so rooms know when to join again. */
  connection: number;
  rooms: RoomSummary[] | null;
  roomsError: string;
  inbox: { items: Notice[]; unread: number } | null;
  /** Why there is no inbox to show. */
  inboxError: string;
  outbox: OutgoingMessage[];
  drafts: Map<string, string>;
  /** Pictures or a recording that are not sent yet, by room. */
  attached: Map<string, Attachment>;
  /** Ids of the messages you saved. */
  saved: Set<string>;
  /** Your messages that are sent later, soonest first. */
  later: LaterMessage[];
  /** Messages you want to be told about again, soonest first. */
  reminders: Reminder[];
  /** No notifications until then. */
  pausedUntil: string | null;
  /** Changes in forms that are not saved yet, see useDraft. */
  forms: Map<string, object>;
  /** The conversation that was open last, to come back to. */
  lastChat: string;
  setLastChat: (room: string) => void;
  call: Call;
  loadRooms: () => void;
  loadInbox: () => void;
  markRead: (room: string) => void;
  /** Shows a change in your list at once, before the server has it. */
  patchRoom: (room: string, change: Partial<RoomSummary>) => void;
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
}
export interface NewMessage {
  room: string;
  content: string;
  picture?: Picture;
  voice?: Voice;
  poll?: NewPoll;
  event?: NewEvent;
  replyTo?: Quote;
}

const Context = createContext<ChatContext | null>(null);
const SEND_TIMEOUT_MS = 30_000;
/** A big file on a slow connection. The server gives up after two minutes. */
const UPLOAD_TIMEOUT_MS = 120_000;
/** The server allows ten messages in ten seconds. */
const TOO_FAST_WAIT_MS = 2500;
const TOO_FAST_TRIES = 8;
const TRY_AGAIN_MS = 5000;
const RECONNECT_MS = 5000;
/** Time for another tab, where the message is on screen, to say that it was read. */
const NOTIFY_AFTER_MS = 700;
const TOO_SLOW =
  'Your connection is too slow for this file. Try again on a better one.';
const WAITING = 'It goes out by itself when you are back online.';
const REMOVED: Record<RemovedReason, string> = {
  left: '',
  removed: 'You were removed from',
  banned: 'You were removed for good from',
  deleted: 'The owner deleted',
};

/** Someone's new name or picture in the conversation with them. */
export const withPerson = <T extends { person: User | null }>(
  room: T,
  user: User,
): T =>
  room.person?.username === user.username ? { ...room, person: user } : room;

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
  const [roomsError, setRoomsError] = useState('');
  const [inbox, setInbox] = useState<ChatContext['inbox']>(null);
  const [inboxError, setInboxError] = useState('');
  const [kept] = useState(() => keptFor(me.username));
  const { drafts, attached, forms } = kept;
  const [outbox, setOutbox] = useState<OutgoingMessage[]>(() =>
    // What was still waiting when the last sign-in ended goes out now.
    kept.outbox
      .filter((item) => !item.sent)
      .map((item) => ({ ...item, error: WAITING, offline: true })),
  );
  /** Copies of what still has to go out, first written first. */
  const toSend = useRef(outbox);
  const [saved, setSaved] = useState<Set<string>>(() => new Set());
  const [later, setLater] = useState<LaterMessage[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [pausedUntil, setPausedUntil] = useState<string | null>(null);
  const pausedNow = useRef(pausedUntil);
  useEffect(() => {
    pausedNow.current = pausedUntil;
  }, [pausedUntil]);
  const [lastChat, setLastChat] = useState('');
  const reading = useRef<string | null>(null);
  const roomsNow = useRef(rooms);
  useEffect(() => {
    roomsNow.current = rooms;
  }, [rooms]);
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
        const list = await call<RoomSummary[]>('/rooms');
        // A newer request is on its way.
        if (mine !== asked.current) return;
        // The list was made before what arrived in the meantime, so it is out of date.
        if (before !== heard.current && triesLeft) return load(triesLeft - 1);
        setRooms(list);
        setRoomsError('');
      } catch (error) {
        if (mine === asked.current) setRoomsError((error as Error).message);
      }
    };
    void load(3);
  }, [call]);

  const loadInbox = useCallback(() => {
    call<NonNullable<ChatContext['inbox']>>('/notifications')
      .then((next) => {
        setInbox(next);
        setInboxError('');
      })
      .catch((error: Error) => setInboxError(error.message));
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
    const isPaused = () =>
      !!pausedNow.current && Date.parse(pausedNow.current) > Date.now();
    let reload = 0;
    let reconnect = 0;
    /** Notifications that wait a moment, with the room they are about. */
    const soon = new Map<number, string>();
    const notifySoon = (room: string, show: () => void) => {
      // The browser shows it already, or will not: that was decided when it came in.
      if (away) return;
      const timer = window.setTimeout(() => {
        soon.delete(timer);
        if (reading.current !== room && !isPaused()) show();
      }, NOTIFY_AFTER_MS);
      soon.set(timer, room);
    };

    socket.on('connect', () => {
      setConnected(true);
      setConnection((n) => n + 1);
      loadRooms();
      loadInbox();
      loadLater();
      loadReminders();
      call<PushSettings>('/push')
        .then((settings) => {
          setPausedUntil(settings.pausedUntil);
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
      setInboxError(problem);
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
    socket.on('messages:gone', loadSoon);
    socket.on('later', ({ problem }: { problem?: string }) => {
      loadLater();
      if (problem) toast(`A message for later was not sent. ${problem}`, true);
    });
    socket.on('reminders', loadReminders);
    socket.on('pause', (now: Pick<PushSettings, 'pausedUntil'>) =>
      setPausedUntil(now.pausedUntil),
    );
    for (const event of ['room', 'message:update', 'room:update', 'online']) {
      socket.on(event, () => heard.current++);
    }
    socket.on(
      'room',
      ({ name, lastMessage }: { name: string; lastMessage: Message }) => {
        const room = roomsNow.current?.find((r) => r.name === name);
        const isNew = lastMessage.sender !== me && reading.current !== name;
        // The first message of a conversation, or one that was hidden.
        if (!room) loadSoon();
        setRooms((list) => {
          const old = list?.find((r) => r.name === name);
          if (!list || !old) return list;
          const names =
            lastMessage.mentions.includes(me) || lastMessage.everyone;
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
        if (isNew && (room?.notify ?? 'all') === 'all') {
          notifySoon(name, () =>
            showNotification(
              isDirect(name)
                ? lastMessage.name
                : `${lastMessage.name} in #${name}`,
              preview(lastMessage),
              tagOf(name),
              `/chat/${name}?message=${lastMessage._id}`,
              go,
            ),
          );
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
        setRooms((list) => list?.filter((r) => r.name !== room) ?? null);
        loadInbox();
        loadReminders();
        // They can never be sent, and nobody would find them again.
        toSend.current = toSend.current.filter((item) => item.room !== room);
        setOutbox((list) => list.filter((item) => item.room !== room));
        // A conversation only goes away when it is empty.
        if (REMOVED[reason] && !isDirect(room)) {
          toast(`${REMOVED[reason]} #${room}`);
        }
      },
    );

    socket.on('notification', (notice: Notice) => {
      setInbox((old) => ({
        items: [notice, ...(old?.items ?? [])],
        unread: (old?.unread ?? 0) + 1,
      }));
      const { type, room, from, messageId } = notice;
      const url =
        type === 'invite' || !messageId
          ? '/inbox'
          : `/chat/${room}?message=${messageId}`;
      if (type === 'reminder' || type === 'event') {
        // Also when this chat is on screen: it is not about a new message.
        const text = plainText(notice.text);
        toast(type === 'reminder' ? `Your reminder: ${text}` : text);
        if (!away && (type === 'reminder' || !isPaused())) {
          const title = type === 'reminder' ? 'Your reminder' : 'Event';
          showNotification(title, text, `notice-${notice._id}`, url, go);
        }
        return;
      }
      const loud = roomsNow.current?.find((r) => r.name === room)?.notify;
      // With "all" the message itself was already shown.
      if (loud === 'all' && type !== 'report') return;
      if (reading.current === room) return;
      notifySoon(room, () =>
        showNotification(
          type === 'invite'
            ? `${from.name} invites you to #${room}`
            : type === 'report'
              ? `${from.name} reported a message in #${room}`
              : `${from.name} in #${room}`,
          notice.text,
          `notice-${notice._id}`,
          url,
          go,
        ),
      );
    });
    socket.on('notifications', loadInbox);
    socket.on('profile', (user: Profile) => {
      // Also reaches your own other tabs and devices.
      if (user.username === me) setUser(user, token);
      setRooms((list) => list?.map((room) => withPerson(room, user)) ?? null);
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
    call,
    loadRooms,
    loadInbox,
    loadLater,
    loadReminders,
    markRead,
    patchRoom,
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

  /** Sends one message, with its picture or recording. */
  const post = useCallback(
    async (item: OutgoingMessage) => {
      const { clientId, room, content, replyTo } = item;
      const { picture, voice, poll, event } = item;
      const file = picture ?? voice;
      if (file && !item.uploadId) {
        const form = new FormData();
        form.append(picture ? 'image' : 'voice', file.blob, 'file');
        const signal = AbortSignal.timeout(UPLOAD_TIMEOUT_MS);
        const upload = await call<{ id: string }>(
          picture ? '/chat/images' : '/chat/voice',
          { method: 'POST', body: form, signal },
        ).catch((error: Error) => {
          // Trying for ever would hold up everything written after it.
          throw signal.aborted ? new ApiError(TOO_SLOW, 408) : error;
        });
        item.uploadId = upload.id;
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
          ...(poll && {
            pollOptions: poll.options,
            pollMultiple: poll.multiple,
          }),
          ...(event && {
            eventAt: event.startsAt,
            eventPlace: event.place,
          }),
        },
      });
      listeners.current.forEach((listener) => listener(message));
    },
    [call],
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

  const sending = useRef(false);
  const askedAgain = useRef(false);
  /**
   * Sends what is in the queue, strictly one after the other: without a connection
   * everything waits, so that a later message never overtakes an earlier one.
   */
  const deliver = useCallback(async () => {
    askedAgain.current = true;
    if (sending.current) return;
    sending.current = true;
    const changeAll = (to: Partial<OutgoingMessage>) => {
      const waiting = new Set(toSend.current.map((o) => o.clientId));
      change((o) => waiting.has(o.clientId), to);
    };
    while (askedAgain.current) {
      askedAgain.current = false;
      changeAll({ error: undefined, offline: false });
      // After signing out it stays with the things kept for the next sign-in.
      while (toSend.current[0] && open.current) {
        const item = toSend.current[0];
        const only = (o: OutgoingMessage) => o.clientId === item.clientId;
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
            const file = item.picture ?? item.voice;
            if (file) URL.revokeObjectURL(file.preview);
          }, 3000);
        } catch (error) {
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
    sending.current = false;
  }, [change, postSlowly]);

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
    if (connection) void deliver();
  }, [connection, deliver]);
  // The live connection may not have noticed that the network was away.
  const waiting = outbox.some((item) => item.offline);
  useEffect(() => {
    if (!waiting) return;
    const again = () => void deliver();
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
      void deliver();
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
      void deliver();
    },
    [outbox, change, deliver],
  );

  const discard = useCallback((clientId: string) => {
    toSend.current = toSend.current.filter((o) => o.clientId !== clientId);
    setOutbox((list) => list.filter((o) => o.clientId !== clientId));
  }, []);

  const value = useMemo(
    () => ({
      me,
      socket,
      connected,
      connection,
      rooms,
      roomsError,
      inbox,
      inboxError,
      outbox,
      drafts,
      attached,
      saved,
      later,
      reminders,
      pausedUntil,
      forms,
      lastChat,
      setLastChat,
      call,
      loadRooms,
      loadInbox,
      markRead,
      patchRoom,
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
      roomsError,
      inbox,
      inboxError,
      outbox,
      drafts,
      attached,
      saved,
      later,
      reminders,
      pausedUntil,
      forms,
      lastChat,
      setLastChat,
      call,
      loadRooms,
      loadInbox,
      markRead,
      patchRoom,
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
