import { Check } from 'lucide-react';
import { useRef, useState } from 'react';
import { useChat } from '../lib/chat';
import { preview } from '../lib/messages';
import type { Message, RoomSummary } from '../lib/types';
import { useUi } from '../lib/ui';
import ChatPicker from './ChatPicker';
import Dialog from './Dialog';

/** Sends a copy of a message to other chats, one press for each. */
export default function ForwardDialog({
  message,
  onClose,
}: {
  message: Message;
  onClose: () => void;
}) {
  const { call } = useChat();
  const { attempt } = useUi();
  const [sent, setSent] = useState<Record<string, 'busy' | 'done' | 'failed'>>(
    {},
  );
  /** The same id when trying again, so it never arrives twice. */
  const ids = useRef(new Map<string, string>());

  const send = async ({ name }: RoomSummary) => {
    if (!ids.current.has(name)) ids.current.set(name, crypto.randomUUID());
    setSent((old) => ({ ...old, [name]: 'busy' }));
    const done = await attempt(() =>
      call(`/chat/messages/${message._id}/forward`, {
        method: 'POST',
        body: { room: name, clientId: ids.current.get(name) },
      }),
    );
    setSent((old) => ({ ...old, [name]: done ? 'done' : 'failed' }));
  };

  return (
    <Dialog title="Forward to" onClose={onClose}>
      <p
        dir="auto"
        className="border-brand text-soft mb-4 line-clamp-2 border-l-3 pl-3 wrap-anywhere"
      >
        {preview(message)}
      </p>
      <ChatPicker except={message.room}>
        {(room, title) =>
          sent[room.name] === 'done' ? (
            <span
              role="status"
              className="flex min-h-11 items-center gap-1.5 px-3 text-sm font-semibold"
            >
              <Check size={16} aria-hidden="true" /> Sent
            </span>
          ) : (
            <button
              className="button-quiet px-3 text-sm"
              aria-label={`Send to ${title}`}
              disabled={sent[room.name] === 'busy'}
              onClick={() => void send(room)}
            >
              Send
            </button>
          )
        }
      </ChatPicker>
    </Dialog>
  );
}
