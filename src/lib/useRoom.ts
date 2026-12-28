import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { ApiError } from './api';
import { useChat } from './chat';
import {
  applyUpdate,
  catchUp,
  mergeMessages,
  withoutGone,
  withPerson,
  withUser,
  type Gone,
} from './messages';
import type {
  HistoryPage,
  Member,
  Message,
  RoomDetails,
  RoomInfo,
  User,
} from './types';

type JoinReply =
  | { ok: true; online: string[]; readers: Record<string, string> }
  | { ok: false; error: string; status: number };
export interface Problem {
  message: string;
  status: number;
}

/** "Typing" disappears by itself if the other person's connection drops. */
const TYPING_LASTS_MS = 5000;

/** The room itself is closed to you, unlike a problem that passes. */
const CLOSED = [403, 404, 409];
/** How many live messages are remembered while a part of the history loads. */
const RECENT = 50;

/** Opens a room and keeps its messages, people, typing and read marks up to date. */
export function useRoom(name: string, atNewest: RefObject<boolean>) {
  const { me, socket, connected, connection, call, markRead, onSaved } =
    useChat();
  const [room, setRoom] = useState<RoomDetails | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [hasMore, setHasMore] = useState(false);
  /** An older part is on screen, after jumping to a message. */
  const [hasNewer, setHasNewer] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const [readers, setReaders] = useState<Record<string, string>>({});
  const [typing, setTyping] = useState<string[]>([]);
  /** What you had read when you opened the room. */
  const [readBefore, setReadBefore] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  /** The last message of someone else that came in while you were here. */
  const [heard, setHeard] = useState<Message | null>(null);
  const lastSeen = useRef('');
  const recent = useRef<Message[]>([]);
  /** Goes up when another part of the history is shown, so late answers are ignored. */
  const view = useRef(0);
  const now = useRef({ messages, hasNewer });
  useEffect(() => {
    now.current = { messages, hasNewer };
  }, [messages, hasNewer]);

  /**
   * The newest part of the history, with what came in while it was on its way. The answer
   * was made before that, so it would be missing.
   */
  const withRecent = useCallback((list: Message[]) => {
    const newest = list.at(-1)?._id ?? '';
    return mergeMessages(
      list,
      recent.current.filter((message) => message._id > newest),
    );
  }, []);
  const add = useCallback(
    (message: Message) => {
      if (message.room !== name) return;
      recent.current = [...recent.current.slice(1 - RECENT), message];
      // While older messages are on screen a new one would leave a silent gap.
      if (now.current.hasNewer) return;
      setMessages((list) => mergeMessages(list, [message]));
    },
    [name],
  );
  // Your own message, also when the live connection is away for a moment.
  useEffect(() => onSaved(add), [onSaved, add]);

  useEffect(() => {
    if (!connected) return;
    const timers = new Map<string, number>();
    const stopTyping = (username: string) => {
      clearTimeout(timers.get(username));
      timers.delete(username);
      setTyping((list) =>
        list.includes(username) ? list.filter((n) => n !== username) : list,
      );
    };
    const changeMember = (
      username: string,
      change: (member: Member) => Member,
    ) =>
      setRoom(
        (old) =>
          old && {
            ...old,
            members: old.members.map((member) =>
              member.user.username === username ? change(member) : member,
            ),
          },
      );

    const handlers = {
      message: (message: Message) => {
        if (message.room !== name) return;
        stopTyping(message.sender);
        if (message.sender !== me.username) setHeard(message);
        add(message);
      },
      'message:update': (message: Message) => {
        if (message.room !== name) return;
        recent.current = applyUpdate(recent.current, message);
        setMessages((list) => applyUpdate(list, message));
      },
      'messages:gone': (event: Gone) => {
        if (event.room !== name) return;
        recent.current = withoutGone(recent.current, event);
        setMessages((list) => withoutGone(list, event));
        // Nothing is left on screen, but there may be older ones.
        const left = withoutGone(now.current.messages, event);
        if (left.length) return;
        now.current.hasNewer = false;
        setHasNewer(false);
        setAttempt((n) => n + 1);
      },
      // Someone deleted their account: their name was in many messages.
      'messages:changed': ({ room }: { room: string }) => {
        if (room === name) setAttempt((n) => n + 1);
      },
      member: ({ room, member }: { room: string; member: Member }) => {
        if (room !== name) return;
        setRoom(
          (old) =>
            old && {
              ...old,
              members: [
                ...old.members.filter(
                  (m) => m.user.username !== member.user.username,
                ),
                member,
              ],
              ...(member.user.username === me.username && {
                role: member.role,
                mutedUntil: member.mutedUntil,
              }),
            },
        );
      },
      'member:left': (event: { room: string; username: string }) => {
        if (event.room !== name) return;
        stopTyping(event.username);
        setRoom(
          (old) =>
            old && {
              ...old,
              members: old.members.filter(
                (m) => m.user.username !== event.username,
              ),
            },
        );
      },
      online: (event: {
        room: string;
        username: string;
        online: boolean;
        at?: string;
      }) => {
        if (event.room !== name) return;
        if (!event.online) stopTyping(event.username);
        changeMember(event.username, (m) => ({ ...m, online: event.online }));
        setRoom((old) =>
          old?.person?.username === event.username
            ? { ...old, lastSeen: event.at ?? null }
            : old,
        );
      },
      'room:update': (info: Partial<RoomInfo>) => {
        if (info.name === name) setRoom((old) => old && { ...old, ...info });
      },
      blocked: (event: { username: string; blocked: boolean }) =>
        setRoom((old) =>
          old?.person?.username === event.username
            ? { ...old, blocked: event.blocked, lastSeen: null }
            : old,
        ),
      typing: (event: { room: string; username: string; typing: boolean }) => {
        if (event.room !== name) return;
        stopTyping(event.username);
        if (!event.typing) return;
        setTyping((list) => [...list, event.username]);
        timers.set(
          event.username,
          window.setTimeout(() => stopTyping(event.username), TYPING_LASTS_MS),
        );
      },
      seen: (event: { room: string; username: string; messageId: string }) => {
        if (event.room !== name) return;
        setReaders((marks) =>
          (marks[event.username] ?? '') >= event.messageId
            ? marks
            : { ...marks, [event.username]: event.messageId },
        );
      },
      profile: (user: User) => {
        changeMember(user.username, (m) => ({ ...m, user }));
        setRoom((old) => old && withPerson(old, user));
        const put = (list: Message[]) => list.map((m) => withUser(m, user));
        recent.current = put(recent.current);
        setMessages(put);
      },
    };
    for (const [event, handler] of Object.entries(handlers)) {
      socket.on(event, handler);
    }

    // Listen first, then load: nothing sent in between can be missed.
    const abort = new AbortController();
    const { signal } = abort;
    const start = async () => {
      const reply = (await socket
        .timeout(10_000)
        // Only looking must not join: you may have left, or someone removed you.
        .emitWithAck('join', { room: name, join: false })) as JoinReply;
      if (signal.aborted) return;
      if (!reply.ok) throw new ApiError(reply.error, reply.status);
      setReaders((marks) => ({ ...marks, ...reply.readers }));
      setReadBefore((old) => old ?? reply.readers[me.username] ?? '');

      const [page, details] = await Promise.all([
        call<HistoryPage>(`/chat/${name}`, { signal }),
        call<RoomDetails>(`/rooms/${name}`, { signal }),
      ]);
      setRoom(details);
      if (!now.current.hasNewer) {
        // Older messages may have been edited while we were away. Someone at the
        // bottom does not need them; someone reading them keeps their place.
        const next = atNewest.current
          ? { messages: page.messages, replaced: true }
          : catchUp(now.current.messages, page.messages, page.hasMore);
        setMessages((list) =>
          next.replaced
            ? mergeMessages(
                next.messages,
                // Keep anything that arrived live while the page was loading.
                list.filter((m) => m._id > (page.messages.at(-1)?._id ?? '')),
              )
            : mergeMessages(list, page.messages),
        );
        if (next.replaced) {
          view.current++;
          setHasMore(page.hasMore);
        }
      }
      setError(null);
      setLoaded(true);
    };
    start().catch((problem: Error) => {
      if (signal.aborted) return;
      setError(
        problem instanceof ApiError
          ? problem
          : { message: 'The server did not answer.', status: 0 },
      );
    });

    return () => {
      abort.abort();
      timers.forEach((timer) => clearTimeout(timer));
      setTyping([]);
      for (const [event, handler] of Object.entries(handlers)) {
        socket.off(event, handler);
      }
      if (socket.connected) socket.emit('leave', { room: name });
      lastSeen.current = '';
    };
  }, [
    name,
    me.username,
    socket,
    connected,
    connection,
    attempt,
    call,
    atNewest,
    add,
  ]);

  // Nobody tells the page when a mute runs out.
  useEffect(() => {
    if (!room) return;
    const ends = [room, ...room.members].flatMap(({ mutedUntil }) =>
      mutedUntil ? [Date.parse(mutedUntil)] : [],
    );
    if (!ends.length) return;
    const timer = setTimeout(
      () => {
        const left = (until: string | null) =>
          until && Date.parse(until) > Date.now() ? until : null;
        setRoom(
          (old) =>
            old && {
              ...old,
              mutedUntil: left(old.mutedUntil),
              members: old.members.map((member) => ({
                ...member,
                mutedUntil: left(member.mutedUntil),
              })),
            },
        );
      },
      Math.max(0, Math.min(...ends) - Date.now()) + 250,
    );
    return () => clearTimeout(timer);
  }, [room]);

  const loadPage = useCallback(
    async (
      query: string,
      show: (page: HistoryPage) => void,
      replaces = false,
    ) => {
      const mine = replaces ? ++view.current : view.current;
      setBusy(true);
      try {
        const page = await call<HistoryPage>(`/chat/${name}${query}`);
        if (mine !== view.current) return 'late';
        show(page);
        return 'shown';
      } catch {
        // The buttons stay, so it can be tried again.
        return 'failed';
      } finally {
        setBusy(false);
      }
    },
    [call, name],
  );

  const loadOlder = useCallback(async () => {
    const oldest = messages[0];
    if (!oldest || busy || !hasMore) return;
    return loadPage(`?before=${oldest._id}`, (page) => {
      setMessages((list) => mergeMessages(page.messages, list));
      setHasMore(page.hasMore);
    });
  }, [messages, busy, hasMore, loadPage]);

  const loadNewer = useCallback(async () => {
    const newest = messages.at(-1);
    if (!newest || busy || !hasNewer) return;
    await loadPage(`?after=${newest._id}`, (page) => {
      setMessages((list) => {
        const next = mergeMessages(list, page.messages);
        return page.hasNewer ? next : withRecent(next);
      });
      setHasNewer(page.hasNewer);
    });
  }, [messages, busy, hasNewer, loadPage, withRecent]);

  /** Shows a message from any time, with the ones around it. */
  const loadAround = useCallback(
    async (id: string) => {
      // Of two quick jumps only the last one counts.
      const mine = ++view.current;
      const page = await call<HistoryPage>(`/chat/${name}?around=${id}`).catch(
        () => null,
      );
      if (mine !== view.current) return 'late';
      if (!page) return 'failed';
      // It may have disappeared since.
      if (!page.messages.some((message) => message._id === id)) return 'gone';
      setMessages(page.hasNewer ? page.messages : withRecent(page.messages));
      setHasMore(page.hasMore);
      setHasNewer(page.hasNewer);
      return 'shown';
    },
    [call, name, withRecent],
  );

  const loadNewest = useCallback(
    () =>
      loadPage(
        '',
        (page) => {
          setMessages(withRecent(page.messages));
          setHasMore(page.hasMore);
          setHasNewer(false);
        },
        true,
      ),
    [loadPage, withRecent],
  );

  /** Tells the others you have read everything shown. */
  const markSeen = useCallback(() => {
    const newest = messages.at(-1);
    if (!newest || !connected || !loaded || hasNewer) return;
    markRead(name);
    if (lastSeen.current >= newest._id) return;
    lastSeen.current = newest._id;
    socket.emit('seen', { room: name, messageId: newest._id });
  }, [messages, connected, loaded, hasNewer, markRead, name, socket]);

  const sendTyping = useCallback(
    (isTyping: boolean) => {
      if (socket.connected) {
        socket.emit('typing', { room: name, typing: isTyping });
      }
    },
    [socket, name],
  );

  return {
    room,
    messages,
    hasMore,
    hasNewer,
    loaded,
    error,
    /** Nothing of the room can be shown. */
    closed: !!error && CLOSED.includes(error.status),
    heard,
    /** Shows a newer version of a message, from an answer of the server. */
    update: useCallback(
      (message: Message) => setMessages((list) => applyUpdate(list, message)),
      [],
    ),
    busy,
    readers,
    readBefore,
    typing,
    loadOlder,
    loadNewer,
    loadAround,
    loadNewest,
    markSeen,
    sendTyping,
    tryAgain: () => setAttempt((n) => n + 1),
  };
}
