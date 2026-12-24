import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { ApiError } from './api';
import { useChat, withPerson } from './chat';
import { applyUpdate, catchUp, mergeMessages, withoutGone } from './messages';
import type { Member, Message, RoomDetails, RoomInfo, User } from './types';

interface HistoryPage {
  messages: Message[];
  hasMore: boolean;
  hasNewer: boolean;
}
type JoinReply =
  | { ok: true; online: string[]; readers: Record<string, string> }
  | { ok: false; error: string; status: number };
export interface Problem {
  message: string;
  status: number;
}

/** "Typing" disappears by itself if the other person's connection drops. */
const TYPING_LASTS_MS = 5000;

/** Opens a room and keeps its messages, people, typing and read marks up to date. */
export function useRoom(name: string, atNewest: RefObject<boolean>) {
  const { me, socket, connected, connection, call, markRead } = useChat();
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
  const lastSeen = useRef('');
  /** Goes up when another part of the history is shown, so late answers are ignored. */
  const view = useRef(0);
  const now = useRef({ messages, hasNewer });
  useEffect(() => {
    now.current = { messages, hasNewer };
  }, [messages, hasNewer]);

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
        // While older messages are on screen a new one would leave a silent gap.
        if (now.current.hasNewer) return;
        setMessages((list) => mergeMessages(list, [message]));
      },
      'message:update': (message: Message) => {
        if (message.room === name) {
          setMessages((list) => applyUpdate(list, message));
        }
      },
      'messages:gone': (event: { room: string; ids: string[] }) => {
        if (event.room !== name) return;
        setMessages((list) => withoutGone(list, event.ids));
        // Nothing is left on screen, but there may be older ones.
        const left = withoutGone(now.current.messages, event.ids);
        if (!left.length) setAttempt((n) => n + 1);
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
      online: (event: { room: string; username: string; online: boolean }) => {
        if (event.room !== name) return;
        if (!event.online) stopTyping(event.username);
        changeMember(event.username, (m) => ({ ...m, online: event.online }));
      },
      'room:update': (info: Partial<RoomInfo>) => {
        if (info.name === name) setRoom((old) => old && { ...old, ...info });
      },
      blocked: (event: { username: string; blocked: boolean }) =>
        setRoom((old) =>
          old?.person?.username === event.username
            ? { ...old, blocked: event.blocked }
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
        const { username, avatar } = user;
        changeMember(username, (m) => ({ ...m, user }));
        setRoom((old) => old && withPerson(old, user));
        setMessages((list) =>
          list.map((m) =>
            m.sender === username ? { ...m, avatar, name: user.name } : m,
          ),
        );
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
        .emitWithAck('join', { room: name })) as JoinReply;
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
        if (mine !== view.current) return false;
        show(page);
        return true;
      } catch {
        // The buttons stay, so it can be tried again.
        return false;
      } finally {
        setBusy(false);
      }
    },
    [call, name],
  );

  const loadOlder = useCallback(async () => {
    const oldest = messages[0];
    if (!oldest || busy || !hasMore) return;
    await loadPage(`?before=${oldest._id}`, (page) => {
      setMessages((list) => mergeMessages(page.messages, list));
      setHasMore(page.hasMore);
    });
  }, [messages, busy, hasMore, loadPage]);

  const loadNewer = useCallback(async () => {
    const newest = messages.at(-1);
    if (!newest || busy || !hasNewer) return;
    await loadPage(`?after=${newest._id}`, (page) => {
      setMessages((list) => mergeMessages(list, page.messages));
      setHasNewer(page.hasNewer);
    });
  }, [messages, busy, hasNewer, loadPage]);

  /** Shows a message from any time, with the ones around it. */
  const loadAround = useCallback(
    async (id: string) => {
      const page = await call<HistoryPage>(`/chat/${name}?around=${id}`).catch(
        () => null,
      );
      // It may have disappeared since.
      if (!page?.messages.some((message) => message._id === id)) return false;
      view.current++;
      setMessages(page.messages);
      setHasMore(page.hasMore);
      setHasNewer(page.hasNewer);
      return true;
    },
    [call, name],
  );

  const loadNewest = useCallback(
    () =>
      loadPage(
        '',
        (page) => {
          setMessages(page.messages);
          setHasMore(page.hasMore);
          setHasNewer(false);
        },
        true,
      ),
    [loadPage],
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
