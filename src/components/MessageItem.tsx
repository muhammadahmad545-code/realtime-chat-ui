import {
  CalendarDays,
  ChartBarBig,
  Check,
  CheckCheck,
  EllipsisVertical,
  Forward,
  FileText,
  ImageIcon,
  Mic,
  Pin,
  Reply,
  Star,
  Sticker as StickerIcon,
  Timer,
} from 'lucide-react';
import { memo, useRef, useState } from 'react';
import { imageUrl } from '../lib/api';
import { clockTime, inSentence } from '../lib/dates';
import { EVERYONE, listNames, onlyEmoji, plainText } from '../lib/messages';
import type { Message, OutgoingMessage, Quote, Role } from '../lib/types';
import { useLongPress } from '../lib/useLongPress';
import { useSwipe } from '../lib/useSwipe';
import Avatar from './Avatar';
import EventCard, { EventTime } from './EventCard';
import FileCard, { FileFacts } from './FileCard';
import MessageMenu, { type MessageActions } from './MessageMenu';
import MessageText from './MessageText';
import PollCard from './PollCard';
import Sticker from './Sticker';
import { stickerName } from './StickerPack';
import VoicePlayer from './VoicePlayer';

const bubble = (mine: boolean, last: boolean) =>
  `max-w-full overflow-hidden rounded-2xl ${
    mine
      ? `bg-mine text-on-mine ${last ? 'rounded-br-md' : ''}`
      : `bg-theirs text-ink ${last ? 'rounded-bl-md' : ''}`
  }`;
const TEXT = 'px-3.5 py-2 wrap-anywhere whitespace-pre-wrap';

/** Reserves the right space before the picture loads, so the page does not jump. */
function frame(width = 320, height = 240) {
  const scale = Math.min(1, 320 / width, 360 / height);
  return {
    width: Math.max(80, width * scale),
    aspectRatio: `${width} / ${height}`,
  };
}

/** The beginning of the message that this one answers. */
export function QuoteText({ quote }: { quote: Quote }) {
  const Icon = quote.hasImage
    ? ImageIcon
    : quote.hasVoice
      ? Mic
      : quote.hasPoll
        ? ChartBarBig
        : quote.hasEvent
          ? CalendarDays
          : quote.file
            ? FileText
            : quote.hasSticker
              ? StickerIcon
              : null;
  const instead = quote.hasVoice
    ? 'Voice message'
    : quote.hasSticker
      ? 'Sticker'
      : (quote.file ?? 'Picture');
  return (
    <>
      <span className="block truncate font-semibold">{quote.name}</span>
      <span className="flex items-center gap-1.5">
        {Icon && <Icon size={14} className="shrink-0" aria-hidden="true" />}
        <span className="truncate">
          {quote.deleted
            ? 'Deleted message'
            : plainText(quote.content) || instead}
        </span>
      </span>
    </>
  );
}

interface Props {
  message: Message;
  /** First of several in a row from one person: shows name and picture. */
  first: boolean;
  /** Last of them: shows the time. */
  last: boolean;
  me: string;
  role: Role;
  muted: boolean;
  /** Only admins write here. */
  silent: boolean;
  /** Who has read it, for your own messages. */
  seenText: string;
  /** Spell out who has seen it (on your newest message). */
  showSeen: boolean;
  /** Just jumped to. */
  found: boolean;
  /** On your own list of starred messages. */
  saved: boolean;
  actions: MessageActions;
}

/** Only drawn again when something about this one message changes. */
export default memo(function MessageItem(props: Props) {
  const { message, first, last, me, role, muted, silent, actions } = props;
  const { sender, content, image, voice, file, sticker } = message;
  const { poll, event, replyTo, reactions } = message;
  const mine = sender === me;
  const from = mine ? 'you' : message.name;
  const [menu, setMenu] = useState<DOMRect | null>(null);
  const canReply = !muted && !silent && !message.deleted;
  const row = useRef<HTMLLIElement>(null);
  const { events: swipe, cancel } = useSwipe(
    () => actions.reply(message),
    canReply,
  );
  const hold = useLongPress((_: Message, at) => {
    cancel(row.current);
    if (!message.deleted) setMenu(at);
  }, false)(message);
  /** A few emoji and nothing else are shown big, without a bubble. */
  const big =
    !image && !file && !poll && !event && !replyTo && !message.forwarded
      ? onlyEmoji(content)
      : 0;

  return (
    <li
      ref={row}
      id={`message-${message._id}`}
      {...hold}
      onTouchStart={(event) => {
        hold.onTouchStart(event);
        swipe.onTouchStart(event);
      }}
      onTouchMove={(event) => {
        hold.onTouchMove(event);
        swipe.onTouchMove(event);
      }}
      onTouchEnd={(event) => {
        hold.onTouchEnd();
        swipe.onTouchEnd(event);
      }}
      onTouchCancel={(event) => {
        hold.onTouchCancel();
        swipe.onTouchCancel(event);
      }}
      className={`message-row group relative flex gap-2.5 ${first ? 'mt-4' : 'mt-1'} ${mine ? 'justify-end' : ''} ${props.found ? 'found' : ''}`}
    >
      <Reply
        size={22}
        aria-hidden="true"
        className="message-pull text-soft absolute top-1/2 -left-9"
      />
      {!mine && (
        <span className="w-9 shrink-0">
          {first && (
            <button
              className="rounded-full"
              onClick={() => actions.profile(sender)}
              aria-label={`About ${message.name}`}
              disabled={sender === '[deleted]'}
            >
              <Avatar
                user={{
                  username: sender,
                  name: message.name,
                  avatar: message.avatar,
                }}
                size={36}
              />
            </button>
          )}
        </span>
      )}
      <div
        className={`flex max-w-[min(84%,36rem)] min-w-0 flex-col ${mine ? 'items-end' : 'items-start'}`}
      >
        {first && !mine && (
          <button
            className="mb-1 max-w-full truncate text-sm font-semibold enabled:hover:underline"
            onClick={() => actions.profile(sender)}
            disabled={sender === '[deleted]'}
          >
            {message.name}
          </button>
        )}
        <div
          className={`flex max-w-full items-center gap-0.5 ${mine ? 'flex-row-reverse' : ''}`}
        >
          {message.deleted ? (
            <p className="border-line text-soft rounded-2xl border px-3.5 py-2 italic">
              Message deleted
            </p>
          ) : (
            <div
              className={
                big || sticker
                  ? 'min-w-0 py-1'
                  : `${bubble(mine, last)} min-w-0`
              }
            >
              {message.forwarded && (
                <p className="flex items-center gap-1.5 px-3.5 pt-2 text-xs font-medium italic">
                  <Forward size={14} aria-hidden="true" /> Forwarded
                </p>
              )}
              {replyTo && (
                <button
                  className={`mx-2 mt-2 block max-w-[calc(100%-1rem)] rounded-lg border-l-3 px-2.5 py-1 text-left text-sm ${mine && !sticker ? 'border-white/60 bg-white/12' : sticker ? 'border-brand bg-field' : 'border-brand bg-ground/70'}`}
                  onClick={() => actions.jump(replyTo._id)}
                  aria-label={`In answer to ${replyTo.name}. Show that message`}
                >
                  <QuoteText quote={replyTo} />
                </button>
              )}
              {image && (
                <button
                  className={`block max-w-full ${replyTo || message.forwarded ? 'mt-2' : ''}`}
                  onClick={() => actions.picture(message)}
                  aria-label={`Picture from ${from}. Open`}
                >
                  <img
                    src={imageUrl(image.id)}
                    alt=""
                    loading="lazy"
                    className="max-w-full object-cover"
                    style={frame(image.width, image.height)}
                  />
                </button>
              )}
              {sticker && (
                <button
                  className="block rounded-2xl"
                  aria-label={`Sticker from ${from}${stickerName(sticker) && `: ${stickerName(sticker)}`}. Open`}
                  onClick={() => actions.sticker(message)}
                >
                  <Sticker sticker={sticker} size={148} />
                </button>
              )}
              {file && <FileCard file={file} />}
              {content && (
                // dir="auto" shows Urdu and Arabic from right to left.
                <p
                  dir="auto"
                  className={
                    big
                      ? big > 2
                        ? 'text-4xl'
                        : 'text-6xl'
                      : `${TEXT} ${poll || event ? 'pb-1 font-semibold' : ''}`
                  }
                >
                  <MessageText
                    text={content}
                    mentions={
                      message.everyone
                        ? [...message.mentions, EVERYONE]
                        : message.mentions
                    }
                    me={me}
                    onPerson={actions.profile}
                  />
                </p>
              )}
              {voice && (
                <div className="px-3 py-2">
                  <VoicePlayer
                    src={imageUrl(voice.id)}
                    seconds={voice.seconds}
                    label={`voice message from ${from}`}
                  />
                </div>
              )}
              {poll && (
                <PollCard
                  message={message}
                  poll={poll}
                  me={me}
                  disabled={muted}
                  onVote={(options) => actions.vote(message, options)}
                  onShowVotes={() => actions.votes(message)}
                />
              )}
              {event && (
                <EventCard
                  message={message}
                  event={event}
                  me={me}
                  disabled={muted}
                  onAnswer={(answer) => actions.answer(message, answer)}
                  onShowAnswers={() => actions.answers(message)}
                />
              )}
            </div>
          )}
          {!message.deleted && (
            <div
              className={`text-soft flex shrink-0 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-60 ${mine ? 'flex-row-reverse' : ''} ${menu ? 'opacity-100' : ''}`}
            >
              <button
                className="hover:bg-field hover:text-ink grid h-9 w-7 place-items-center rounded-lg pointer-coarse:h-11"
                aria-label={`Actions for this message from ${from}`}
                aria-haspopup="dialog"
                onClick={(event) =>
                  setMenu(event.currentTarget.getBoundingClientRect())
                }
              >
                <EllipsisVertical size={18} />
              </button>
              {canReply && (
                <button
                  className="hover:bg-field hover:text-ink hidden h-9 w-8 place-items-center rounded-lg pointer-fine:grid"
                  aria-label={`Reply to ${from}`}
                  title="Reply"
                  onClick={() => actions.reply(message)}
                >
                  <Reply size={18} />
                </button>
              )}
            </div>
          )}
        </div>

        {reactions.length > 0 && (
          <ul className="relative z-10 -mt-1 flex flex-wrap gap-1 px-1">
            {reactions.map(({ emoji, users }) => {
              const on = users.includes(me);
              return (
                <li key={emoji}>
                  <button
                    className={`border-ground flex min-h-7 items-center gap-1 rounded-full border-2 px-2 text-sm font-semibold ${on ? 'bg-tint' : 'bg-field'}`}
                    aria-pressed={on}
                    aria-label={`${emoji} from ${listNames(users)}`}
                    title={listNames(users)}
                    disabled={muted}
                    onClick={() => actions.react(message, emoji, !on)}
                  >
                    {emoji}
                    <span className="tabular-nums">{users.length}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {(last || message.pinned || message.editedAt || props.saved) && (
          <span className="text-soft mt-1 flex items-center gap-1.5 text-xs">
            {message.pinned && (
              <span className="flex items-center gap-1">
                <Pin size={13} aria-hidden="true" /> Pinned
              </span>
            )}
            {props.saved && (
              <span className="flex items-center gap-1">
                <Star size={13} aria-hidden="true" /> Starred
              </span>
            )}
            {message.editedAt && <span>Edited</span>}
            {last && (
              <time dateTime={message.createdAt}>
                {clockTime(message.createdAt)}
              </time>
            )}
            {last && message.expiresAt && (
              <span title={`Disappears ${inSentence(message.expiresAt)}`}>
                <Timer size={13} aria-hidden="true" />
                <span className="sr-only">
                  Disappears {inSentence(message.expiresAt)}
                </span>
              </span>
            )}
            {mine && last && !message.deleted && (
              <span className="flex items-center gap-1" title={props.seenText}>
                {props.seenText === 'Sent' ? (
                  <Check size={15} aria-hidden="true" />
                ) : (
                  <CheckCheck size={15} aria-hidden="true" />
                )}
                <span className={props.showSeen ? '' : 'sr-only'}>
                  {props.seenText}
                </span>
              </span>
            )}
          </span>
        )}
      </div>
      {menu && (
        <MessageMenu
          message={message}
          me={me}
          role={role}
          muted={muted}
          silent={silent}
          saved={props.saved}
          actions={actions}
          anchor={menu}
          onClose={() => setMenu(null)}
        />
      )}
    </li>
  );
});

/** Your message before the server has it. */
export function OutgoingItem({
  item,
  onRetry,
  onDiscard,
}: {
  item: OutgoingMessage;
  onRetry: () => void;
  onDiscard: () => void;
}) {
  const { picture, voice, document, sticker, poll, event, replyTo } = item;
  return (
    <li className="mt-1 flex justify-end">
      <div className="flex max-w-[min(84%,36rem)] flex-col items-end">
        <div
          className={`${sticker ? '' : bubble(true, true)} ${item.error ? '' : 'opacity-70'}`}
        >
          {replyTo && (
            <div
              className={`mx-2 mt-2 rounded-lg border-l-3 px-2.5 py-1 text-sm ${sticker ? 'border-brand bg-field' : 'border-white/60 bg-white/12'}`}
            >
              <QuoteText quote={replyTo} />
            </div>
          )}
          {sticker && <Sticker sticker={sticker} size={148} />}
          {document && (
            <div className="flex w-72 max-w-full items-center gap-3 p-2.5">
              <FileFacts name={document.name} size={document.size} />
            </div>
          )}
          {picture && (
            <img
              src={picture.preview}
              alt="Your picture"
              className="max-w-full object-cover"
              style={frame(picture.width, picture.height)}
            />
          )}
          {item.content && (
            <p
              dir="auto"
              className={`${TEXT} ${poll || event ? 'pb-1 font-semibold' : ''}`}
            >
              {item.content}
            </p>
          )}
          {voice && (
            <div className="px-3 py-2">
              <VoicePlayer
                src={voice.preview}
                seconds={voice.seconds}
                label="your voice message"
              />
            </div>
          )}
          {event && (
            <div className="w-72 max-w-full px-3.5 pb-2.5">
              <EventTime {...event} />
            </div>
          )}
          {poll && (
            <ul className="w-72 max-w-full px-3.5 pb-2.5">
              {poll.options.map((text) => (
                <li key={text} dir="auto" className="py-1.5 wrap-anywhere">
                  {text}
                </li>
              ))}
            </ul>
          )}
        </div>
        {item.error ? (
          <div role="alert" className="mt-1 text-right text-sm">
            <p className="text-danger">Not sent. {item.error}</p>
            <button className="p-1 font-semibold underline" onClick={onRetry}>
              Try again
            </button>
            <button className="p-1 font-semibold underline" onClick={onDiscard}>
              Delete
            </button>
          </div>
        ) : (
          <span className="text-soft mt-1 text-xs">
            Sending…{item.progress === undefined ? '' : ` ${item.progress}%`}
            {item.progress !== undefined && (
              <button
                className="p-1 font-semibold underline"
                onClick={onDiscard}
              >
                Cancel
              </button>
            )}
          </span>
        )}
      </div>
    </li>
  );
}
