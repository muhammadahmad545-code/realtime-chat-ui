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
import { io, type Socket } from 'socket.io-client';
import { API_URL, ApiError, request } from './api';
import { useSession, type Session } from './session';
import type {
  Message,
  OutgoingMessage,
  Picture,
  RoomSummary,
  User,
} from './types';

interface ChatContext {
  me: User;
  socket: Socket;
  connected: boolean;
  /** Goes up on every (re)connect, so rooms know when to join again. */
  connection: number;
  rooms: RoomSummary[] | null;
  roomsError: string;
  outbox: OutgoingMessage[];
  drafts: Map<string, string>;
  call: <T>(
    path: string,
    options?: { method?: string; body?: object; signal?: AbortSignal },
  ) => Promise<T>;
  loadRooms: () => void;
  markRead: (room: string) => void;
  /** Tells the list which room is on screen, so it is not counted as unread. */
  setOpenRoom: (room: string | null) => void;
  send: (room: string, content: string, picture?: Picture) => void;
  retry: (clientId: string) => void;
  discard: (clientId: string) => void;
}

const Context = createContext<ChatContext | null>(null);
const SESSION_ENDED = 'Your sign-in has ended. Please sign in again.';

/** The live connection and everything shared between the room list and the open room. */
export function ChatProvider({
  session,
  children,
}: {
  session: Session;
  children: ReactNode;
}) {
  const { signOut, setUser } = useSession();
  const { token, user: me } = session;
  const [connected, setConnected] = useState(false);
  const [connection, setConnection] = useState(0);
  const [rooms, setRooms] = useState<RoomSummary[] | null>(null);
  const [roomsError, setRoomsError] = useState('');
  const [outbox, setOutbox] = useState<OutgoingMessage[]>([]);
  const [drafts] = useState(() => new Map<string, string>());
  const openRoom = useRef<string | null>(null);
  const [socket] = useState(() =>
    io(API_URL, { auth: { token }, autoConnect: false }),
  );

  const call: ChatContext['call'] = useCallback(
    async (path, options) => {
      try {
        return await request(path, { ...options, token });
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          signOut(SESSION_ENDED);
        }
        throw error;
      }
    },
    [token, signOut],
  );

  const loadRooms = useCallback(() => {
    call<RoomSummary[]>('/rooms')
      .then((list) => {
        setRooms(list);
        setRoomsError('');
      })
      .catch((error: Error) => setRoomsError(error.message));
  }, [call]);

  useEffect(() => {
    const me = session.user.username;
    socket.on('connect', () => {
      setConnected(true);
      setConnection((n) => n + 1);
      loadRooms();
    });
    socket.on('disconnect', (reason) => {
      setConnected(false);
      // The server ends a connection when the sign-in runs out. Trying again gives the reason.
      if (reason === 'io server disconnect') socket.connect();
    });
    socket.on('connect_error', (error) => {
      if (error.message === 'unauthorized') signOut(SESSION_ENDED);
      else if (!socket.connected) {
        setRoomsError('Cannot reach the server. Trying again…');
      }
    });
    socket.on(
      'room',
      (update: { name: string; lastMessage: Message; online: number }) => {
        setRooms((list) => {
          const old = list?.find((room) => room.name === update.name);
          const isNew =
            update.lastMessage.sender !== me &&
            openRoom.current !== update.name;
          return [
            {
              ...update,
              opened: old?.opened ?? false,
              unread: (old?.unread ?? 0) + (old?.opened && isNew ? 1 : 0),
            },
            ...(list ?? []).filter((room) => room !== old),
          ];
        });
      },
    );
    socket.on(
      'online',
      ({ room, online }: { room: string; online: number }) => {
        setRooms(
          (list) =>
            list?.map((r) => (r.name === room ? { ...r, online } : r)) ?? null,
        );
      },
    );
    socket.on('profile', (user: User) => {
      // Also reaches your own other tabs and devices.
      if (user.username === me) setUser(user);
    });
    socket.connect();
    return () => {
      socket.off();
      socket.disconnect();
    };
  }, [socket, session.user.username, loadRooms, signOut, setUser]);

  const markRead = useCallback((name: string) => {
    setRooms((list) => {
      const room = list?.find((r) => r.name === name);
      if (!list || !room || (room.opened && !room.unread)) return list;
      return list.map((r) =>
        r === room ? { ...r, opened: true, unread: 0 } : r,
      );
    });
  }, []);

  const setOpenRoom = useCallback((room: string | null) => {
    openRoom.current = room;
  }, []);

  const deliver = useCallback(
    async (item: OutgoingMessage) => {
      const change = (values: Partial<OutgoingMessage>) =>
        setOutbox((list) =>
          list.map((o) =>
            o.clientId === item.clientId ? { ...o, ...values } : o,
          ),
        );
      change({ error: undefined });
      let { imageId } = item;
      try {
        if (item.picture && !imageId) {
          const form = new FormData();
          form.append('image', item.picture.blob, 'picture');
          const upload = await call<{ id: string }>('/chat/images', {
            method: 'POST',
            body: form,
          });
          imageId = upload.id;
          change({ imageId });
        }
        await call<Message>('/chat/send', {
          method: 'POST',
          body: {
            room: item.room,
            content: item.content,
            clientId: item.clientId,
            imageId,
            imageWidth: imageId && item.picture?.width,
            imageHeight: imageId && item.picture?.height,
          },
        });
        // The room shows the saved copy, which arrives live or with the history.
        setTimeout(() => {
          setOutbox((list) => list.filter((o) => o.clientId !== item.clientId));
          if (item.picture) URL.revokeObjectURL(item.picture.preview);
        }, 3000);
      } catch (error) {
        const refused = error instanceof ApiError && error.status === 400;
        change({
          error: (error as Error).message,
          // An uploaded picture is only kept for an hour; after a refusal, upload again.
          ...(refused && { imageId: undefined }),
        });
      }
    },
    [call],
  );

  const send = useCallback(
    (room: string, content: string, picture?: Picture) => {
      const item: OutgoingMessage = {
        clientId: crypto.randomUUID(),
        room,
        content,
        picture,
        createdAt: new Date().toISOString(),
      };
      setOutbox((list) => [...list, item]);
      void deliver(item);
    },
    [deliver],
  );

  const retry = useCallback(
    (clientId: string) => {
      const item = outbox.find((o) => o.clientId === clientId);
      if (item) void deliver(item);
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
      outbox,
      drafts,
      call,
      loadRooms,
      markRead,
      setOpenRoom,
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
      outbox,
      drafts,
      call,
      loadRooms,
      markRead,
      setOpenRoom,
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
