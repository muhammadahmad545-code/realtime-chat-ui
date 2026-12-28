import {
  CalendarPlus,
  Check,
  CircleHelp,
  Download,
  ExternalLink,
  Map,
  MapPin,
  Video,
  X,
  type LucideIcon,
} from 'lucide-react';
import { toCalendar, toGoogle } from '../lib/calendar';
import { dayName, timeSpan } from '../lib/dates';
import { saveFile } from '../lib/files';
import { isOver, plainText } from '../lib/messages';
import { readPlace, type PlaceLink } from '../lib/place';
import type { Answer, ChatEvent, Message, NewEvent } from '../lib/types';
import { useUi } from '../lib/ui';
import { useLastChoice } from '../lib/useLastChoice';

const ANSWERS: [Answer, string, LucideIcon][] = [
  ['going', 'I’m coming', Check],
  ['maybe', 'Maybe', CircleHelp],
  ['no', 'I can’t', X],
];
const LEADS_TO: Record<PlaceLink['kind'], [string, LucideIcon]> = {
  map: ['Open map', Map],
  call: ['Join the call', Video],
  link: ['Open link', ExternalLink],
};
/** On a bubble of any colour. */
const BUTTON =
  '[&>svg]:shrink-0 inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-current/10 px-2.5 py-1 text-sm font-semibold transition-colors hover:bg-current/18 pointer-coarse:min-h-11';

/** Where it is, with a button instead of the address of a website. */
function EventPlace({ place }: { place: string }) {
  const { name, links } = readPlace(place);
  return (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <p dir="auto" className="flex gap-1.5 text-sm wrap-anywhere">
        <MapPin size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
        <span className="sr-only">Place: </span>
        <span className="line-clamp-3 min-w-0">{name}</span>
      </p>
      <div className="flex flex-wrap gap-1.5">
        {links.map(({ href, kind, host }, i) => {
          const [words, Icon] = LEADS_TO[kind];
          // A website that is not known is named where a finger can see it too.
          const named = kind === 'link' && name !== host;
          const text = named ? `Open ${host}` : words;
          return (
            <a
              key={i}
              href={href}
              target="_blank"
              rel="noopener noreferrer nofollow"
              data-tip={`Opens ${host} in a new tab`}
              aria-label={`${text}: ${name === host || named ? name : `${name}, ${host}`}`}
              // Also where the whole row leads somewhere else.
              className={`${BUTTON} relative z-10`}
            >
              <Icon size={16} aria-hidden="true" />
              <span className="wrap-anywhere">{text}</span>
            </a>
          );
        })}
      </div>
    </div>
  );
}

/** The day as on a calendar, with the time and place next to it. */
export function EventTime({ startsAt, endsAt, place }: NewEvent) {
  const date = new Date(startsAt);
  return (
    <div className="flex items-start gap-3">
      <span
        aria-hidden="true"
        className="shadow-card grid w-12 shrink-0 overflow-hidden rounded-xl bg-white text-center text-[#291b00]"
      >
        <span className="bg-accent text-xs leading-5 font-bold">
          {date.toLocaleDateString([], { month: 'short' })}
        </span>
        <span className="font-display text-xl leading-8 font-bold">
          {date.getDate()}
        </span>
      </span>
      <div className="min-w-0 flex-1">
        <time dateTime={startsAt} className="block leading-snug">
          <span className="block font-semibold">{dayName(startsAt)}</span>
          <span className="block text-sm">{timeSpan(startsAt, endsAt)}</span>
        </time>
        {place && <EventPlace place={place} />}
      </div>
    </div>
  );
}

/** When and where something is, and who comes. Its name is the text above. */
export default function EventCard({
  message,
  event,
  me,
  disabled,
  onAnswer,
  onShowAnswers,
}: {
  message: Message;
  event: ChatEvent;
  me: string;
  disabled: boolean;
  onAnswer: (answer: Answer | null) => Promise<unknown>;
  onShowAnswers: () => void;
}) {
  const { answers, cancelled, startsAt, endsAt, place } = event;
  const { toast } = useUi();
  const over = isOver(event);
  const [mine, choose] = useLastChoice(
    ANSWERS.find(([answer]) => answers[answer].includes(me))?.[0] ?? null,
    onAnswer,
  );
  const people = Object.values(answers).flat().length;
  const entry = {
    id: message._id,
    name: plainText(message.content),
    startsAt,
    endsAt,
    place,
    url: `${location.origin}/chat/${message.room}?message=${message._id}`,
  };
  const save = () => {
    const file = new Blob([toCalendar(entry)], { type: 'text/calendar' });
    saveFile('event.ics', file);
    toast('Saved in your downloads. Open the file to add the event.');
  };
  return (
    <div className="w-80 max-w-full px-3.5 pb-3.5">
      <EventTime startsAt={startsAt} endsAt={endsAt} place={place} />
      {cancelled || over ? (
        <p className="mt-3 font-semibold">
          {cancelled ? 'Cancelled' : 'This event is over'}
        </p>
      ) : (
        <div
          role="group"
          aria-label={`Your answer to ${message.content}`}
          className="mt-3.5 grid grid-cols-[repeat(auto-fit,minmax(4.75rem,1fr))] gap-1.5"
        >
          {ANSWERS.map(([answer, text, Icon]) => {
            const chosen = mine === answer;
            return (
              <button
                key={answer}
                className={`grid justify-items-center gap-0.5 rounded-xl border-2 px-1 py-2 text-[0.8rem] font-semibold transition-colors ${chosen ? 'border-current bg-current/12' : 'border-transparent bg-current/8 enabled:hover:bg-current/14'}`}
                aria-pressed={chosen}
                disabled={disabled}
                onClick={() => choose(chosen ? null : answer)}
              >
                <Icon size={18} strokeWidth={2.5} aria-hidden="true" />
                <span>{text}</span>{' '}
                <span className="text-xs tabular-nums">
                  {answers[answer].length}
                  <span className="sr-only">
                    {answers[answer].length === 1 ? ' person' : ' people'}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
      {people > 0 && (
        <button
          className="mt-1.5 min-h-8 text-sm font-semibold underline underline-offset-3"
          onClick={onShowAnswers}
        >
          See who
        </button>
      )}
      {!cancelled && !over && (
        <div
          role="group"
          aria-label="Add to your calendar"
          className="mt-2 border-t border-current/15 pt-3"
        >
          <p aria-hidden="true" className="mb-2 text-sm font-semibold">
            Add to your calendar
          </p>
          <div className="flex flex-wrap gap-1.5 *:grow">
            <a
              href={toGoogle(entry)}
              target="_blank"
              rel="noopener noreferrer"
              data-tip="Opens Google Calendar with everything filled in"
              className={BUTTON}
            >
              <CalendarPlus size={16} aria-hidden="true" /> Google
            </a>
            <button
              data-tip="Saves a small file. Open it to add the event to Apple Calendar, Outlook or another app"
              className={BUTTON}
              onClick={save}
            >
              <Download size={16} aria-hidden="true" /> Apple, Outlook
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
