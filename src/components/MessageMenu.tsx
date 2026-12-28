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
import {
  canEdit,
  canForward,
  isDirect,
  isOver,
  plainText,
} from '../lib/messages';
import { placeNextTo } from '../lib/placeNextTo';
import type { Answer, GameKind, Message, Role } from '../lib/types';
import { useCopy } from '../lib/ui';
import type { ChangeList } from './ChecklistCard';
import Dialog from './Dialog';
import ErrorBoundary from './ErrorBoundary';
import Menu, { MenuItem, MenuLine } from './Menu';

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
  /** Ticks something off a checklist, adds to it, or takes from it. */
  list: (
    message: Message,
    ...change: Parameters<ChangeList>
  ) => ReturnType<ChangeList>;
  /** True when the server took it. */
  move: (message: Message, place: number) => Promise<boolean>;
  /** Or takes the offer back while nobody has made a move. */
  giveUp: (message: Message) => void;
  /** Asks for a new game. */
  play: (kind: GameKind) => void;
  /** Someone has paid their part of a bill, or not after all. */
  paid: (message: Message, username: string, paid: boolean) => Promise<unknown>;
  /** Opens a picture that can be looked at once. */
  once: (message: Message) => void;
  /** Calls the other person. */
  call: (video: boolean) => void;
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
  over,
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
  /** Your role is higher than that of whoever wrote it. */
  over: boolean;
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
  const reacted = (emoji: string) =>
    !!message.reactions.find((r) => r.emoji === emoji)?.users.includes(me);
  const react = (emoji: string) => {
    onClose();
    actions.react(message, emoji, !reacted(emoji));
  };

  const { poll, event, pinned } = message;
  const writes = !muted && !silent;
  const choices: [boolean, LucideIcon, string, (message: Message) => void][] = [
    [writes, Reply, 'Reply', actions.reply],
    [
      !!message.content,
      Copy,
      'Copy text',
      ({ content }) => void copy(plainText(content)),
    ],
    [canForward(message), Forward, 'Forward', actions.forward],
    [
      true,
      saved ? StarOff : Star,
      saved ? 'Remove star' : 'Star',
      () => actions.save(message, !saved),
    ],
    [!!message.sticker, Sticker, 'Open sticker', actions.sticker],
    [true, Bell, 'Remind me', actions.remind],
    [true, Eye, 'Seen and reactions', actions.info],
    [mine && writes && canEdit(message), Pencil, 'Edit', actions.edit],
    [
      !!poll && !poll.closed && (mine || over),
      ChartBarBig,
      'End poll',
      actions.closePoll,
    ],
    [
      !!event && !event.cancelled && !isOver(event) && (mine || over),
      CalendarX,
      'Cancel event',
      actions.cancelEvent,
    ],
    [
      staff || direct,
      pinned ? PinOff : Pin,
      pinned ? 'Unpin' : 'Pin',
      () => actions.pin(message, !pinned),
    ],
    // An owner deals with it directly; between two people there is nobody to tell.
    [!mine && !direct && role !== 'owner', Flag, 'Report', actions.report],
  ];

  if (allEmoji) {
    const style = placeNextTo(anchor);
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
    <Menu title="Message actions" at={anchor} onClose={onClose}>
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
      {choices.map(
        ([shown, Icon, text, act]) =>
          shown && (
            <MenuItem key={text} Icon={Icon} onClick={() => act(message)}>
              {text}
            </MenuItem>
          ),
      )}
      <MenuLine />
      <MenuItem Icon={Trash2} danger onClick={() => actions.remove(message)}>
        Delete
      </MenuItem>
    </Menu>
  );
}
