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
import { isDirect, keptFirst, preview } from './messages';
import { useSession, type Session } from './session';
import type {
  LaterMessage,
  Message,
  NewPoll,
  Notice,
  OutgoingMessage,
  Picture,
  Profile,
  Quote,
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
  outbox: OutgoingMessage[];
  drafts: Map<string, string>;
  /** A picture or recording that is not sent yet, by room. */
  attached: Map<string, Attachment>;
  /** Ids of the messages you saved. */
  saved: Set<string>;
  /** Your messages that are sent later, soonest first. */
  later: LaterMessage[];
  /** Changes in forms that are not saved yet, see useDraft. */
  forms: Map<string, object>;
  /** The conversation that was open last, to come back to. */
  lastChat: string;
  setLastChat: (room: string) => void;
  call: Call;
  loadRooms: () => void;
  loadInbox: () => void;
  markRead: (room: string) => void;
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
  picture?: Picture;
  voice?: Voice;
}
export interface NewMessage extends Attachment {
  room: string;
  content: string;
  poll?: NewPoll;
  replyTo?: Quote;
}

const Context = createContext<ChatContext | null>(null);
const SEND_TIMEOUT_MS = 45_000;
const SESSION_ENDED = 'Your sign-in has ended. Please sign in again.';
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
  const { signOut, setUser } = useSession();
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
  const [outbox, setOutbox] = useState<OutgoingMessage[]>([]);
  const [drafts] = useState(() => new Map<string, string>());
  const [attached] = useState(() => new Map<string, Attachment>());
  const [saved, setSaved] = useState<Set<string>>(() => new Set());
  const [later, setLater] = useState<LaterMessage[]>([]);
  const [forms] = useState(() => new Map<string, object>());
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
          signOut({ notice: SESSION_ENDED });
        }
        throw error;
      }
    },
    [token, signOut],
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
    // The number is only an extra: without it the page itself shows the problem.
    call<NonNullable<ChatContext['inbox']>>('/notifications')
      .then(setInbox)
      .catch(() => {});
  }, [call]);

  const loadLater = useCallback(() => {
    call<LaterMessage[]>('/later')
      .then(setLater)
      .catch(() => {});
  }, [call]);

  const markRead = useCallback((name: string) => {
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

  useEffect(() => {
    const me = session.user.username;
    const patchRoom = (name: string, change: Partial<RoomSummary>) =>
      setRooms(
        (list) =>
          list?.map((room) =>
            room.name === name ? { ...room, ...change } : room,
          ) ?? null,
      );
    const open = (room: string) => navigateRef.current(`/chat/${room}`);
    let reload = 0;

    socket.on('connect', () => {
      setConnected(true);
      setConnection((n) => n + 1);
      loadRooms();
      loadInbox();
      loadLater();
      call<string[]>('/saved/ids')
        .then((ids) => setSaved(new Set(ids)))
        .catch(() => {});
      // It may have been changed on another device in the meantime.
      call<Profile>('/auth/me')
        .then(setUser)
        .catch(() => {});
    });
    socket.on('disconnect', (reason) => {
      setConnected(false);
      // The server ends a connection when the sign-in runs out. Trying again gives the reason.
      if (reason === 'io server disconnect') socket.connect();
    });
    socket.on('connect_error', (error) => {
      if (error.message === 'unauthorized') signOut({ notice: SESSION_ENDED });
      else if (!socket.connected) {
        setRoomsError('Cannot reach the server. Trying again…');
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
          showNotification(
            isDirect(name)
              ? lastMessage.name
              : `${lastMessage.name} in #${name}`,
            preview(lastMessage),
            `room-${name}`,
            () => open(name),
          );
        }
      },
    );
    socket.on('message:update', (message: Message) => {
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
    socket.on('read', ({ room }: { room: string }) => markRead(room));
    socket.on(
      'removed',
      ({ room, reason }: { room: string; reason: RemovedReason }) => {
        setRooms((list) => list?.filter((r) => r.name !== room) ?? null);
        loadInbox();
        if (REMOVED[reason]) toast(`${REMOVED[reason]} #${room}`);
      },
    );

    socket.on('notification', (notice: Notice) => {
      setInbox((old) => ({
        items: [notice, ...(old?.items ?? [])],
        unread: (old?.unread ?? 0) + 1,
      }));
      const { type, room, from } = notice;
      const loud = roomsNow.current?.find((r) => r.name === room)?.notify;
      // With "all" the message itself was already shown.
      if (loud === 'all' && type !== 'report') return;
      if (reading.current === room) return;
      showNotification(
        type === 'invite'
          ? `${from.name} invites you to #${room}`
          : type === 'report'
            ? `${from.name} reported a message in #${room}`
            : `${from.name} in #${room}`,
        notice.text,
        `notice-${notice._id}`,
        () => (type === 'invite' ? navigateRef.current('/inbox') : open(room)),
      );
    });
    socket.on('notifications', loadInbox);
    socket.on('profile', (user: Profile) => {
      // Also reaches your own other tabs and devices.
      if (user.username === me) setUser(user);
      setRooms((list) => list?.map((room) => withPerson(room, user)) ?? null);
    });
    socket.connect();
    return () => {
      clearTimeout(reload);
      socket.off();
      socket.disconnect();
    };
  }, [
    socket,
    session.user.username,
    call,
    loadRooms,
    loadInbox,
    loadLater,
    markRead,
    signOut,
    setUser,
    toast,
  ]);

  const setReading = useCallback((room: string | null) => {
    reading.current = room;
  }, []);

  /** One after the other, so they arrive in the order they were written. */
  const queue = useRef(Promise.resolve());
  const deliver = useCallback(
    (item: OutgoingMessage) => {
      const change = (values: Partial<OutgoingMessage>) =>
        setOutbox((list) =>
          list.map((o) =>
            o.clientId === item.clientId ? { ...o, ...values } : o,
          ),
        );
      const post = async () => {
        const signal = AbortSignal.timeout(SEND_TIMEOUT_MS);
        const { picture, voice, poll } = item;
        let { uploadId } = item;
        const file = picture ?? voice;
        if (file && !uploadId) {
          const form = new FormData();
          form.append(picture ? 'image' : 'voice', file.blob, 'file');
          const upload = await call<{ id: string }>(
            picture ? '/chat/images' : '/chat/voice',
            { method: 'POST', body: form, signal },
          );
          uploadId = upload.id;
          change({ uploadId });
        }
        await call<Message>('/chat/send', {
          method: 'POST',
          signal,
          body: {
            room: item.room,
            content: item.content,
            clientId: item.clientId,
            replyTo: item.replyTo?._id,
            ...(picture && {
              imageId: uploadId,
              imageWidth: picture.width,
              imageHeight: picture.height,
            }),
            ...(voice && { voiceId: uploadId, voiceSeconds: voice.seconds }),
            ...(poll && {
              pollOptions: poll.options,
              pollMultiple: poll.multiple,
            }),
          },
        });
      };

      change({ error: undefined, offline: false });
      queue.current = queue.current.then(post).then(
        () => {
          change({ sent: true });
          // The room shows the saved copy, which arrives live or with the history.
          setTimeout(() => {
            setOutbox((list) =>
              list.filter((o) => o.clientId !== item.clientId),
            );
            const file = item.picture ?? item.voice;
            if (file) URL.revokeObjectURL(file.preview);
          }, 3000);
        },
        (error: Error) => {
          const answered = error instanceof ApiError && error.status > 0;
          change({
            error: answered
              ? error.message
              : 'It goes out by itself when you are back online.',
            offline: !answered,
            // An upload is only kept for an hour; after a refusal, upload again.
            ...(answered && { uploadId: undefined }),
          });
        },
      );
    },
    [call],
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
  const outboxNow = useRef(outbox);
  useEffect(() => {
    outboxNow.current = outbox;
  }, [outbox]);
  useEffect(() => {
    if (connection) {
      outboxNow.current.filter((item) => item.offline).forEach(deliver);
    }
  }, [connection, deliver]);

  const send = useCallback(
    (message: NewMessage) => {
      const item: OutgoingMessage = {
        ...message,
        clientId: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
      };
      setOutbox((list) => [...list, item]);
      deliver(item);
    },
    [deliver],
  );

  const retry = useCallback(
    (clientId: string) => {
      const item = outbox.find((o) => o.clientId === clientId);
      if (item) deliver(item);
    },
    [outbox, deliver],
  );

  const discard = useCallback((clientId: string) => {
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
      outbox,
      drafts,
      attached,
      saved,
      later,
      forms,
      lastChat,
      setLastChat,
      call,
      loadRooms,
      loadInbox,
      markRead,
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
      outbox,
      drafts,
      attached,
      saved,
      later,
      forms,
      lastChat,
      setLastChat,
      call,
      loadRooms,
      loadInbox,
      markRead,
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
