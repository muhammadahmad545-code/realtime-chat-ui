import {
  CalendarDays,
  ChartBarBig,
  Check,
  CheckCheck,
  CircleDashed,
  Contact,
  EllipsisVertical,
  Forward,
  Gamepad2,
  FileText,
  ImageIcon,
  ListChecks,
  MapPin,
  Mic,
  Phone,
  Pin,
  ReceiptText,
  Reply,
  Star,
  Sticker as StickerIcon,
  Timer,
  type LucideIcon,
} from 'lucide-react';
import { memo, useRef, useState } from 'react';
import { imageUrl } from '../lib/api';
import { useChoice } from '../lib/choices';
import { clockTime, inSentence } from '../lib/dates';
import {
  EVERYONE,
  listNames,
  onlyEmoji,
  plainText,
  GONE,
} from '../lib/messages';
import type {
  AboutStatus,
  Message,
  OutgoingMessage,
  Quote,
  Role,
} from '../lib/types';
import { useLongPress } from '../lib/useLongPress';
import { useSwipe } from '../lib/useSwipe';
import { GAMES } from '../lib/games';
import { money } from '../lib/money';
import Avatar from './Avatar';
import BillCard from './BillCard';
import CallCard from './CallCard';
import ChecklistCard from './ChecklistCard';
import ContactCard from './ContactCard';
import EventCard, { EventTime } from './EventCard';
import LocationCard from './LocationCard';
import FileCard, { FileFacts } from './FileCard';
import GameCard from './GameCard';
import MessageMenu, { type MessageActions } from './MessageMenu';
import MessageText from './MessageText';
import OnceCard from './OnceCard';
import PollCard from './PollCard';
import Sticker from './Sticker';
import { stickerName } from './StickerPack';
import VoicePlayer from './VoicePlayer';

const bubble = (mine: boolean, last: boolean) =>
  `bubble max-w-full overflow-hidden ${
    mine
      ? `bubble-mine ${last ? 'rounded-br-(--corner-end)' : ''}`
      : `bubble-theirs ${last ? 'rounded-bl-(--corner-end)' : ''}`
  }`;
const TEXT = 'px-3.5 py-2 wrap-anywhere whitespace-pre-wrap';
/** The text is what a poll, an event or a checklist is called. */
const NAME = 'pb-1 font-semibold';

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
  const kinds: [boolean, LucideIcon, string][] = [
    [quote.hasImage, ImageIcon, 'Picture'],
    [quote.once, ImageIcon, 'One-time picture'],
    [quote.hasGame, Gamepad2, 'Game'],
    [quote.hasBill, ReceiptText, 'Bill'],
    [quote.hasVoice, Mic, 'Voice message'],
    [quote.hasPoll, ChartBarBig, 'Poll'],
    [quote.hasEvent, CalendarDays, 'Event'],
    [quote.hasList, ListChecks, 'Checklist'],
    [quote.hasLocation, MapPin, 'Location'],
    [quote.hasContact, Contact, 'Contact'],
    [quote.hasCall, Phone, 'Call'],
    [!!quote.file, FileText, quote.file ?? ''],
    [quote.hasSticker, StickerIcon, 'Sticker'],
  ];
  const [, Icon, instead] = kinds.find(([is]) => is) ?? [];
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

/** The beginning of the status that a message answers. */
export function StatusQuote({
  about,
  whose,
}: {
  about: AboutStatus;
  /** "Your status" */
  whose: string;
}) {
  return (
    <>
      <span className="flex items-center gap-1.5 font-semibold">
        <CircleDashed size={14} aria-hidden="true" className="shrink-0" />
        {whose}
      </span>
      <span dir="auto" className="line-clamp-2 wrap-anywhere">
        {about.text ? plainText(about.text) : 'Picture'}
      </span>
    </>
  );
}

/** Around what a message answers. */
const answered = (onBubble: boolean) =>
  `mx-2 mt-2 block max-w-[calc(100%-1rem)] rounded-lg border-l-3 px-2.5 py-1 text-left text-sm ${onBubble ? 'border-white/60 bg-white/12' : 'border-brand bg-field'}`;

interface Props {
  message: Message;
  /** First of several in a row from one person: shows name and picture. */
  first: boolean;
  /** Last of them: shows the time. */
  last: boolean;
  me: string;
  /** The name of the other person, in a conversation. */
  other?: string;
  role: Role;
  /** Your role is higher than that of whoever wrote it. */
  over: boolean;
  /** Muted, or the other person is blocked or gone: you can only read. */
  muted: boolean;
  /** Only admins write here. */
  silent: boolean;
  /** Who has read it, for your own messages. */
  seenText: string;
  /** Spell out who has seen it (on your newest message). */
  showSeen: boolean;
  /** Just jumped to. */
  found: boolean;
  /** A one-time picture that was on this screen. */
  looked: boolean;
  /** On your own list of starred messages. */
  saved: boolean;
  actions: MessageActions;
}

/** Only drawn again when something about this one message changes. */
export default memo(function MessageItem(props: Props) {
  const { message, first, last, me, role, over, muted, silent, actions } =
    props;
  const { other } = props;
  const { sender, content, image, voice, file, sticker } = message;
  const { poll, event, list, location, contact, call } = message;
  const { game, bill, once } = message;
  const { about, replyTo, reactions } = message;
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
  const alone = ![
    image,
    file,
    poll,
    event,
    list,
    bill,
    once,
    about,
    replyTo,
    message.forwarded,
  ].some(Boolean);
  const big = alone ? onlyEmoji(content) : 0;
  // Shows the time again when it should look different.
  useChoice('clock');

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
      className={`message-row group relative flex gap-2.5 ${first ? 'tight:mt-2 mt-4' : 'tight:mt-0.5 mt-1'} ${mine ? 'justify-end' : ''} ${props.found ? 'found' : ''}`}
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
              disabled={sender === GONE}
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
            className="on-backdrop mb-1 max-w-full truncate text-sm font-semibold enabled:hover:underline"
            onClick={() => actions.profile(sender)}
            disabled={sender === GONE}
          >
            {message.name}
          </button>
        )}
        <div
          className={`flex max-w-full items-center gap-0.5 ${mine ? 'flex-row-reverse' : ''}`}
        >
          {message.deleted ? (
            <p className="bubble border-line text-soft border bg-(--behind-text) px-3.5 py-2 italic">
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
                  className={answered(mine && !sticker)}
                  onClick={() => actions.jump(replyTo._id)}
                  aria-label={`In answer to ${replyTo.name}. Show that message`}
                >
                  <QuoteText quote={replyTo} />
                </button>
              )}
              {about && (
                <div className={answered(mine)}>
                  <StatusQuote
                    about={about}
                    whose={mine ? 'Their status' : 'Your status'}
                  />
                </div>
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
              {location && (
                <LocationCard
                  location={location}
                  title={
                    message.forwarded
                      ? 'A place on the map'
                      : `Where ${mine ? 'you were' : `${message.name} was`}`
                  }
                />
              )}
              {contact && (
                <ContactCard
                  person={contact}
                  me={me}
                  onProfile={actions.profile}
                />
              )}
              {call && (
                <CallCard
                  call={call}
                  mine={mine}
                  onCall={canReply ? () => actions.call(call.video) : undefined}
                />
              )}
              {once && (
                <OnceCard
                  once={once}
                  mine={mine}
                  looked={props.looked}
                  other={other}
                  onOpen={() => actions.once(message)}
                />
              )}
              {game && (
                <GameCard
                  game={game}
                  me={me}
                  other={other}
                  disabled={muted}
                  mayAsk={canReply}
                  onMove={(place) => actions.move(message, place)}
                  onGiveUp={() => actions.giveUp(message)}
                  onAgain={actions.play}
                />
              )}
              {content && (
                // dir="auto" shows Urdu and Arabic from right to left.
                <p
                  dir="auto"
                  className={
                    big
                      ? big > 2
                        ? 'text-4xl'
                        : 'text-6xl'
                      : `${TEXT} ${poll || event || list || bill ? NAME : ''}`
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
              {list && (
                <ChecklistCard
                  message={message}
                  items={list.items}
                  me={me}
                  mayClear={mine || over}
                  disabled={muted}
                  mayAdd={canReply}
                  onChange={(...change) => actions.list(message, ...change)}
                />
              )}
              {bill && (
                <BillCard
                  message={message}
                  bill={bill}
                  me={me}
                  onPaid={(...share) => actions.paid(message, ...share)}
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
              className={`text-soft flex shrink-0 rounded-lg bg-(--behind-text) opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-60 ${mine ? 'flex-row-reverse' : ''} ${menu ? 'opacity-100' : ''}`}
            >
              <button
                className="hover:bg-field hover:text-ink grid h-9 w-7 place-items-center rounded-lg pointer-coarse:h-11"
                aria-label={`Actions for this message from ${from}`}
                data-tip="More"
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
                  data-tip="Reply"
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
                    className={`reaction ${on ? 'reaction-on' : ''}`}
                    aria-pressed={on}
                    aria-label={`${emoji} from ${listNames(users)}`}
                    data-tip={listNames(users)}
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
          <span className="on-backdrop text-soft tight:mt-0.5 mt-1 flex items-center gap-1.5 text-xs">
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
              <span data-tip={`Disappears ${inSentence(message.expiresAt)}`}>
                <Timer size={13} aria-hidden="true" />
                <span className="sr-only">
                  Disappears {inSentence(message.expiresAt)}
                </span>
              </span>
            )}
            {mine && last && !message.deleted && (
              <span
                className="flex items-center gap-1"
                data-tip={props.seenText}
              >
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
          over={over}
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
  const { list, location, contact, about, game, bill, once } = item;
  const lines = poll?.options ?? list;
  return (
    <li className="mt-1 flex justify-end">
      <div className="flex max-w-[min(84%,36rem)] flex-col items-end">
        <div
          className={`${sticker ? '' : bubble(true, true)} ${item.error ? '' : 'opacity-70'}`}
        >
          {replyTo && (
            <div className={answered(!sticker)}>
              <QuoteText quote={replyTo} />
            </div>
          )}
          {about && (
            <div className={answered(true)}>
              <StatusQuote about={about} whose="Their status" />
            </div>
          )}
          {location && (
            <LocationCard location={location} title="Where you were" />
          )}
          {contact && (
            <div className="flex w-72 max-w-full items-center gap-3 p-3">
              <Avatar user={contact} size={48} />
              <span className="font-semibold wrap-anywhere">
                {contact.name}
              </span>
            </div>
          )}
          {sticker && <Sticker sticker={sticker} size={148} />}
          {document && (
            <div className="flex w-72 max-w-full items-center gap-3 p-2.5">
              <FileFacts name={document.name} size={document.size} />
            </div>
          )}
          {once && (
            <OnceCard
              once={{ opened: false, openUntil: null }}
              mine
              looked={false}
              onOpen={() => {}}
            />
          )}
          {game && <p className={TEXT}>{GAMES[game].name}</p>}
          {picture && !once && (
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
              className={`${TEXT} ${lines || event || bill ? NAME : ''}`}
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
          {bill && (
            <p className="font-display px-3.5 pb-2.5 text-3xl font-bold">
              {money(bill.amount, bill.currency)}
            </p>
          )}
          {event && (
            <div className="w-72 max-w-full px-3.5 pb-2.5">
              <EventTime {...event} />
            </div>
          )}
          {lines && (
            <ul className="w-72 max-w-full px-3.5 pb-2.5">
              {lines.map((text, i) => (
                <li key={i} dir="auto" className="py-1.5 wrap-anywhere">
                  {text}
                </li>
              ))}
            </ul>
          )}
        </div>
        {item.error ? (
          <div role="alert" className="on-backdrop mt-1 text-right text-sm">
            <p className="text-danger">Not sent. {item.error}</p>
            <button className="p-1 font-semibold underline" onClick={onRetry}>
              Try again
            </button>
            <button className="p-1 font-semibold underline" onClick={onDiscard}>
              Delete
            </button>
          </div>
        ) : (
          <span className="on-backdrop text-soft mt-1 text-xs">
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
