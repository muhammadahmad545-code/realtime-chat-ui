import { useCallback, useEffect, useRef, useState } from 'react';
import { useChat } from './chat';
import { catchUp, mergeMessages } from './messages';
import type { Message, User } from './types';

interface HistoryPage {
  messages: Message[];
  hasMore: boolean;
}
type JoinReply =
  | { ok: true; users: User[]; readers: Record<string, string> }
  | { ok: false; error: string };

/** "Typing" disappears by itself if the other person's connection drops. */
const TYPING_LASTS_MS = 5000;

/** Joins a room and keeps its messages, people, typing and read marks up to date. */
export function useRoom(room: string) {
  const { socket, connected, connection, call, markRead } = useChat();
  const [messages, setMessages] = useState<Message[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [readers, setReaders] = useState<Record<string, string>>({});
  const [typing, setTyping] = useState<string[]>([]);
  const [attempt, setAttempt] = useState(0);
  const lastSeen = useRef('');
  const messagesNow = useRef(messages);
  useEffect(() => {
    messagesNow.current = messages;
  }, [messages]);

  useEffect(() => {
    if (!connected) return;
    const timers = new Map<string, number>();
    const stopTyping = (name: string) => {
      clearTimeout(timers.get(name));
      timers.delete(name);
      setTyping((list) => list.filter((n) => n !== name));
    };

    const onMessage = (message: Message) => {
      if (message.room !== room) return;
      setMessages((list) => mergeMessages(list, [message]));
      stopTyping(message.sender);
    };
    const onUsers = (event: { room: string; users: User[] }) => {
      if (event.room !== room) return;
      setUsers(event.users);
      const here = new Set(event.users.map((user) => user.username));
      setTyping((list) => list.filter((name) => here.has(name)));
    };
    const onTyping = (event: {
      room: string;
      username: string;
      typing: boolean;
    }) => {
      if (event.room !== room) return;
      stopTyping(event.username);
      if (!event.typing) return;
      setTyping((list) => [...list, event.username]);
      timers.set(
        event.username,
        window.setTimeout(() => stopTyping(event.username), TYPING_LASTS_MS),
      );
    };
    const onSeen = (event: {
      room: string;
      username: string;
      messageId: string;
    }) => {
      if (event.room !== room) return;
      setReaders((marks) =>
        (marks[event.username] ?? '') >= event.messageId
          ? marks
          : { ...marks, [event.username]: event.messageId },
      );
    };
    const onProfile = ({ username, avatar }: User) => {
      setUsers((list) =>
        list.map((u) => (u.username === username ? { username, avatar } : u)),
      );
      setMessages((list) =>
        list.map((m) => (m.sender === username ? { ...m, avatar } : m)),
      );
    };

    socket.on('message', onMessage);
    socket.on('users', onUsers);
    socket.on('typing', onTyping);
    socket.on('seen', onSeen);
    socket.on('profile', onProfile);

    // Listen first, then load: nothing sent in between can be missed.
    const abort = new AbortController();
    const start = async () => {
      const reply = (await socket
        .timeout(10_000)
        .emitWithAck('join', { room })) as JoinReply;
      if (abort.signal.aborted) return;
      if (!reply.ok) throw new Error(reply.error);
      setUsers(reply.users);
      setReaders((marks) => ({ ...marks, ...reply.readers }));

      const page = await call<HistoryPage>(`/chat/${room}`, {
        signal: abort.signal,
      });
      const next = catchUp(messagesNow.current, page.messages, page.hasMore);
      setMessages((list) =>
        next.replaced
          ? mergeMessages(
              next.messages,
              // Keep anything that arrived live while the page was loading.
              list.filter((m) => m._id > (page.messages.at(-1)?._id ?? '')),
            )
          : mergeMessages(list, page.messages),
      );
      if (next.replaced) setHasMore(page.hasMore);
      setError('');
      setLoaded(true);
    };
    start().catch((problem: Error) => {
      if (!abort.signal.aborted) setError(problem.message);
    });

    return () => {
      abort.abort();
      timers.forEach((timer) => clearTimeout(timer));
      setTyping([]);
      socket.off('message', onMessage);
      socket.off('users', onUsers);
      socket.off('typing', onTyping);
      socket.off('seen', onSeen);
      socket.off('profile', onProfile);
      if (socket.connected) socket.emit('leave', { room });
      lastSeen.current = '';
    };
  }, [room, socket, connected, connection, attempt, call]);

  const loadOlder = useCallback(async () => {
    const oldest = messages[0];
    if (!oldest || loadingOlder || !hasMore) return;
    setLoadingOlder(true);
    try {
      const page = await call<HistoryPage>(
        `/chat/${room}?before=${oldest._id}`,
      );
      setMessages((list) => mergeMessages(page.messages, list));
      setHasMore(page.hasMore);
    } catch {
      // The button stays, so it can be tried again.
    } finally {
      setLoadingOlder(false);
    }
  }, [messages, loadingOlder, hasMore, call, room]);

  /** Tells the others you have read everything shown. */
  const markSeen = useCallback(() => {
    const newest = messages.at(-1);
    if (!newest || !connected || !loaded) return;
    markRead(room);
    if (lastSeen.current >= newest._id) return;
    lastSeen.current = newest._id;
    socket.emit('seen', { room, messageId: newest._id });
  }, [messages, connected, loaded, markRead, room, socket]);

  const sendTyping = useCallback(
    (isTyping: boolean) => {
      if (socket.connected) socket.emit('typing', { room, typing: isTyping });
    },
    [socket, room],
  );

  return {
    messages,
    hasMore,
    loaded,
    error,
    loadingOlder,
    users,
    readers,
    typing,
    loadOlder,
    markSeen,
    sendTyping,
    tryAgain: () => setAttempt((n) => n + 1),
  };
}
