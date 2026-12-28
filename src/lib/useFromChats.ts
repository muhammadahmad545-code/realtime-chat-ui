import { useEffect, useRef } from 'react';
import type { Message, MessageInChat } from './types';
import { useLoad } from './useLoad';

/** Messages of one kind from your chats, kept up to date while they change. */
export function useFromChats(path: string, kind: 'event' | 'bill') {
  const shown = useRef<MessageInChat[] | null>(null);
  const loaded = useLoad<MessageInChat[]>(path, {
    events: [
      'message',
      // In all your chats, also those that are not open.
      'room',
      'message:update',
      'messages:gone',
      'notification',
      'removed',
    ],
    when: (heard) => {
      const { lastMessage, _id, ids, type, reason, ...message } =
        heard as Partial<Message> & {
          lastMessage?: Message;
          ids?: string[];
          type?: string;
          reason?: string;
        };
      const known = (id?: string) =>
        !!shown.current?.some(({ message }) => message._id === id);
      return (
        !!(message[kind] ?? lastMessage?.[kind]) ||
        !!reason ||
        type === kind ||
        known(_id) ||
        !!ids?.some(known)
      );
    },
  });
  const { data } = loaded;
  useEffect(() => {
    shown.current = data;
  }, [data]);
  return loaded;
}
