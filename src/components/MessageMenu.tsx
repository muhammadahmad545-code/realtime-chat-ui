import {
  Copy,
  Flag,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Reply,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { lazy, Suspense, useState, type CSSProperties } from 'react';
import { isDirect } from '../lib/messages';
import type { Message, Role } from '../lib/types';
import { useCopy } from '../lib/ui';
import Dialog from './Dialog';

const EmojiPanel = lazy(() => import('./EmojiPanel'));
const QUICK = ['👍', '❤️', '😂', '😮', '🎉', '🙏'];

/** What can be done with a message. The same functions for every message in the room. */
export interface MessageActions {
  reply: (message: Message) => void;
  edit: (message: Message) => void;
  remove: (message: Message) => void;
  react: (message: Message, emoji: string, on: boolean) => void;
  pin: (message: Message, pinned: boolean) => void;
  report: (message: Message) => void;
  jump: (id: string) => void;
  profile: (username: string) => void;
}

/** Next to the button on a wide screen; the phone style is in index.css. */
function placeNextTo(button: DOMRect): CSSProperties | undefined {
  if (!matchMedia('(min-width: 48rem)').matches) return undefined;
  const above = button.top > innerHeight / 2;
  return {
    left: Math.max(8, Math.min(button.left - 110, innerWidth - 340)),
    right: 'auto',
    top: above ? 'auto' : button.bottom + 4,
    bottom: above ? innerHeight - button.top + 4 : 'auto',
  };
}

export default function MessageMenu({
  message,
  me,
  role,
  muted,
  actions,
  anchor,
  onClose,
}: {
  message: Message;
  me: string;
  role: Role;
  muted: boolean;
  actions: MessageActions;
  anchor: DOMRect;
  onClose: () => void;
}) {
  const copy = useCopy();
  const [allEmoji, setAllEmoji] = useState(false);
  const mine = message.sender === me;
  const staff = role !== 'member';
  const direct = isDirect(message.room);
  const style = placeNextTo(anchor);
  const reacted = (emoji: string) =>
    !!message.reactions.find((r) => r.emoji === emoji)?.users.includes(me);
  const react = (emoji: string) => {
    onClose();
    actions.react(message, emoji, !reacted(emoji));
  };

  const item = (
    Icon: LucideIcon,
    text: string,
    act: () => void,
    red = false,
  ) => (
    <button
      className={`button-plain w-full ${red ? 'text-danger' : ''}`}
      onClick={() => {
        onClose();
        act();
      }}
    >
      <Icon size={18} aria-hidden="true" />
      {text}
    </button>
  );

  if (allEmoji) {
    return (
      <Dialog
        look="menu"
        title="Choose an emoji"
        onClose={onClose}
        style={style && { ...style, width: 'auto', padding: 0 }}
      >
        <div className="flex justify-center">
          <Suspense fallback={<p className="p-6">Loading…</p>}>
            <EmojiPanel onPick={react} />
          </Suspense>
        </div>
      </Dialog>
    );
  }
  return (
    <Dialog look="menu" title="Message actions" onClose={onClose} style={style}>
      {!muted && (
        <div className="border-line mb-1 flex justify-between border-b pb-1">
          {QUICK.map((emoji) => (
            <button
              key={emoji}
              className={`hover:bg-field grid h-11 flex-1 place-items-center rounded-xl text-xl md:h-9 ${reacted(emoji) ? 'bg-tint' : ''}`}
              aria-label={`React with ${emoji}`}
              aria-pressed={reacted(emoji)}
              onClick={() => react(emoji)}
            >
              {emoji}
            </button>
          ))}
          <button
            className="hover:bg-field text-soft grid h-11 flex-1 place-items-center rounded-xl md:h-9"
            aria-label="More emoji"
            onClick={() => setAllEmoji(true)}
          >
            <Plus size={20} />
          </button>
        </div>
      )}
      {!muted && item(Reply, 'Reply', () => actions.reply(message))}
      {message.content &&
        item(Copy, 'Copy text', () => void copy(message.content))}
      {mine && !muted && item(Pencil, 'Edit', () => actions.edit(message))}
      {(staff || direct) &&
        (message.pinned
          ? item(PinOff, 'Unpin', () => actions.pin(message, false))
          : item(Pin, 'Pin', () => actions.pin(message, true)))}
      {/* An owner deals with it directly; between two people there is nobody to tell. */}
      {!mine &&
        !direct &&
        role !== 'owner' &&
        item(Flag, 'Report', () => actions.report(message))}
      {(mine || staff) &&
        item(Trash2, 'Delete', () => actions.remove(message), true)}
    </Dialog>
  );
}
