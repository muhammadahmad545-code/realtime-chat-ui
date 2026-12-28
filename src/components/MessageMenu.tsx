import {
  Bell,
  CalendarX,
  ChartBarBig,
  Copy,
  Eye,
  Flag,
  Forward,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Reply,
  Star,
  StarOff,
  Sticker,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { PARTS } from '../lib/lazy';
import { canEdit, isDirect, isOver, plainText } from '../lib/messages';
import { placeNextTo } from '../lib/placeNextTo';
import type { Answer, Message, Role } from '../lib/types';
import { useCopy } from '../lib/ui';
import Dialog from './Dialog';
import ErrorBoundary from './ErrorBoundary';

const EmojiPanel = lazy(PARTS.emoji);
export const NO_EMOJI =
  'The emoji could not be loaded. Load the page again to try once more.';
const QUICK = ['👍', '❤️', '😂', '😮', '🎉', '🙏'];

/** What can be done with a message. The same functions for every message in the chat. */
export interface MessageActions {
  reply: (message: Message) => void;
  edit: (message: Message) => void;
  remove: (message: Message) => void;
  react: (message: Message, emoji: string, on: boolean) => void;
  pin: (message: Message, pinned: boolean) => void;
  report: (message: Message) => void;
  forward: (message: Message) => void;
  save: (message: Message, on: boolean) => void;
  /** Who has seen it and who reacted. */
  info: (message: Message) => void;
  /** Ends when the server has it, or has refused it. */
  vote: (message: Message, options: number[]) => Promise<unknown>;
  /** Who voted for what. */
  votes: (message: Message) => void;
  closePoll: (message: Message) => void;
  /** Without an answer, yours is taken back. */
  answer: (message: Message, answer: Answer | null) => Promise<unknown>;
  /** Who comes. */
  answers: (message: Message) => void;
  cancelEvent: (message: Message) => void;
  remind: (message: Message) => void;
  /** Opens it as big as the screen. */
  picture: (message: Message) => void;
  /** To look at it, keep it or send it too. */
  sticker: (message: Message) => void;
  jump: (id: string) => void;
  profile: (username: string) => void;
}

export default function MessageMenu({
  message,
  me,
  role,
  muted,
  silent,
  saved,
  actions,
  anchor,
  onClose,
}: {
  message: Message;
  me: string;
  role: Role;
  muted: boolean;
  /** May not write here, but react and vote. */
  silent: boolean;
  saved: boolean;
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
      className={`button-plain w-full md:min-h-9 ${red ? 'text-danger' : ''}`}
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
        style={
          style && { ...style, width: 'auto', padding: 0, maxHeight: 'none' }
        }
      >
        <div className="flex justify-center">
          <ErrorBoundary small={NO_EMOJI}>
            <Suspense fallback={<p className="p-6">Loading…</p>}>
              <EmojiPanel onPick={react} />
            </Suspense>
          </ErrorBoundary>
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
      {!muted && !silent && item(Reply, 'Reply', () => actions.reply(message))}
      {message.content &&
        item(Copy, 'Copy text', () => void copy(plainText(message.content)))}
      {!message.poll &&
        !message.event &&
        item(Forward, 'Forward', () => actions.forward(message))}
      {saved
        ? item(StarOff, 'Remove star', () => actions.save(message, false))
        : item(Star, 'Star', () => actions.save(message, true))}
      {message.sticker &&
        item(Sticker, 'Open sticker', () => actions.sticker(message))}
      {item(Bell, 'Remind me', () => actions.remind(message))}
      {item(Eye, 'Seen and reactions', () => actions.info(message))}
      {mine &&
        !muted &&
        !silent &&
        canEdit(message) &&
        item(Pencil, 'Edit', () => actions.edit(message))}
      {message.poll &&
        !message.poll.closed &&
        (mine || staff) &&
        item(ChartBarBig, 'End poll', () => actions.closePoll(message))}
      {message.event &&
        !message.event.cancelled &&
        !isOver(message.event) &&
        (mine || staff) &&
        item(CalendarX, 'Cancel event', () => actions.cancelEvent(message))}
      {(staff || direct) &&
        (message.pinned
          ? item(PinOff, 'Unpin', () => actions.pin(message, false))
          : item(Pin, 'Pin', () => actions.pin(message, true)))}
      {/* An owner deals with it directly; between two people there is nobody to tell. */}
      {!mine &&
        !direct &&
        role !== 'owner' &&
        item(Flag, 'Report', () => actions.report(message))}
      {item(Trash2, 'Delete', () => actions.remove(message), true)}
    </Dialog>
  );
}
