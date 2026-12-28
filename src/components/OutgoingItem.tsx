import { GAMES } from '../lib/games';
import { money } from '../lib/money';
import type { OutgoingMessage } from '../lib/types';
import Avatar from './Avatar';
import { answered, bubble, frame, NAME, TEXT } from './bubble';
import { EventTime } from './EventCard';
import { FileFacts } from './FileCard';
import LocationCard from './LocationCard';
import OnceCard from './OnceCard';
import { QuoteText, StatusQuote } from './Quote';
import Sticker from './Sticker';
import VoicePlayer from './VoicePlayer';

/** Your message before the server has it. */
export default function OutgoingItem({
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
