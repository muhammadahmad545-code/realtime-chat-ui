import { CalendarPlus, Check, MapPin } from 'lucide-react';
import { toCalendar } from '../lib/calendar';
import { inSentence } from '../lib/dates';
import { saveFile } from '../lib/files';
import { isOver, plainText, splitLinks } from '../lib/messages';
import type { Answer, ChatEvent, Message, NewEvent } from '../lib/types';
import { useLastChoice } from '../lib/useLastChoice';

const ANSWERS: [Answer, string][] = [
  ['going', 'I’m coming'],
  ['maybe', 'Maybe'],
  ['no', 'I can’t'],
];

/** The day as on a calendar, with the time and place next to it. */
export function EventTime({ startsAt, place }: NewEvent) {
  const date = new Date(startsAt);
  return (
    <div className="flex items-start gap-3">
      <span
        aria-hidden="true"
        className="grid w-12 shrink-0 overflow-hidden rounded-lg bg-white text-center text-[#291b00]"
      >
        <span className="bg-accent text-xs leading-5 font-bold">
          {date.toLocaleDateString([], { month: 'short' })}
        </span>
        <span className="font-display text-xl leading-8 font-bold">
          {date.getDate()}
        </span>
      </span>
      <div className="min-w-0 text-sm">
        <time dateTime={startsAt} className="block font-semibold">
          {inSentence(startsAt).replace(/^./, (letter) => letter.toUpperCase())}
        </time>
        {place && (
          <span dir="auto" className="flex gap-1.5 wrap-anywhere">
            <MapPin size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
            <span className="min-w-0">
              <span className="sr-only">Place: </span>
              {splitLinks(place).map(({ text, href }, i) =>
                href ? (
                  <a
                    key={i}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="underline underline-offset-3"
                  >
                    {text}
                  </a>
                ) : (
                  text
                ),
              )}
            </span>
          </span>
        )}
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
  const { answers, cancelled, startsAt, place } = event;
  const over = isOver(event);
  const [mine, choose] = useLastChoice(
    ANSWERS.find(([answer]) => answers[answer].includes(me))?.[0] ?? null,
    onAnswer,
  );
  const people = Object.values(answers).flat().length;
  const save = () => {
    const file = toCalendar({
      id: message._id,
      name: plainText(message.content),
      startsAt,
      place,
      url: `${location.origin}/chat/${message.room}?message=${message._id}`,
    });
    saveFile('event.ics', new Blob([file], { type: 'text/calendar' }));
  };
  return (
    <div className="w-72 max-w-full px-3.5 pb-2.5">
      <EventTime startsAt={startsAt} place={place} />
      {cancelled || over ? (
        <p className="mt-2.5 font-semibold">
          {cancelled ? 'Cancelled' : 'This event is over'}
        </p>
      ) : (
        <div
          role="group"
          aria-label={`Your answer to ${message.content}`}
          className="mt-3 space-y-1"
        >
          {ANSWERS.map(([answer, text]) => {
            const chosen = mine === answer;
            return (
              <button
                key={answer}
                className="flex min-h-9 w-full items-center gap-2.5 rounded-lg text-left enabled:hover:bg-current/10 pointer-coarse:min-h-11"
                aria-pressed={chosen}
                disabled={disabled}
                onClick={() => choose(chosen ? null : answer)}
              >
                <span
                  aria-hidden="true"
                  className="grid size-5 shrink-0 place-items-center rounded-full border-2 border-current"
                >
                  {chosen && <Check size={13} strokeWidth={4} />}
                </span>
                <span className="flex-1">{text}</span>
                <span className="font-semibold tabular-nums">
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
      <div className="mt-1 flex flex-wrap items-center gap-x-4">
        {people > 0 && (
          <button
            className="min-h-8 text-sm font-semibold underline underline-offset-3"
            onClick={onShowAnswers}
          >
            See who
          </button>
        )}
        {!cancelled && !over && (
          <button
            className="flex min-h-8 items-center gap-1.5 text-sm font-semibold underline underline-offset-3"
            onClick={save}
          >
            <CalendarPlus size={15} aria-hidden="true" /> Add to calendar
          </button>
        )}
      </div>
    </div>
  );
}
