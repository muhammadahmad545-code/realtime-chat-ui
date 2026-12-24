import { Check } from 'lucide-react';
import { useRef, useState } from 'react';
import type { Message, Poll } from '../lib/types';

/** The answers of a poll. The question is the text above them. */
export default function PollCard({
  message,
  poll,
  me,
  disabled,
  onVote,
  onShowVotes,
}: {
  message: Message;
  poll: Poll;
  me: string;
  disabled: boolean;
  onVote: (options: number[]) => Promise<unknown>;
  onShowVotes: () => void;
}) {
  const voters = new Set(poll.options.flatMap((option) => option.users)).size;
  /** Your choice until the server has it, so that quick clicks add up. */
  const [chosenNow, setChosenNow] = useState<number[] | null>(null);
  const clicks = useRef(0);
  const sending = useRef<Promise<unknown>>(Promise.resolve());
  const mine =
    chosenNow ??
    poll.options.flatMap(({ users }, i) => (users.includes(me) ? [i] : []));
  const choose = (option: number) => {
    const others = poll.multiple ? mine.filter((i) => i !== option) : [];
    const next = mine.includes(option) ? others : [...others, option];
    const click = ++clicks.current;
    setChosenNow(next);
    // One after the other, or an earlier choice could arrive last.
    sending.current = sending.current
      .then(() => (click === clicks.current ? onVote(next) : undefined))
      .then(() => {
        if (click === clicks.current) setChosenNow(null);
      });
  };
  return (
    <div className="w-72 max-w-full px-3.5 pb-2.5">
      <p className="mb-1.5 text-sm">
        {poll.closed
          ? 'This poll has ended'
          : poll.multiple
            ? 'Choose one or more'
            : 'Choose one'}
      </p>
      <ul aria-label={`Answers to ${message.content}`}>
        {poll.options.map(({ text, users }, i) => {
          const chosen = mine.includes(i);
          const share = voters ? (users.length / voters) * 100 : 0;
          return (
            <li key={text}>
              <button
                className="grid w-full grid-cols-[1.25rem_1fr_auto] items-center gap-x-2.5 gap-y-1 rounded-lg py-1.5 text-left enabled:hover:bg-current/10"
                aria-pressed={chosen}
                disabled={disabled || poll.closed}
                onClick={() => choose(i)}
              >
                <span
                  aria-hidden="true"
                  className={`grid size-5 place-items-center border-2 border-current ${poll.multiple ? 'rounded-md' : 'rounded-full'}`}
                >
                  {chosen && <Check size={13} strokeWidth={4} />}
                </span>
                <span dir="auto" className="wrap-anywhere">
                  {text}
                </span>
                <span className="font-semibold tabular-nums">
                  {users.length}
                  <span className="sr-only">
                    {users.length === 1 ? ' vote' : ' votes'}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className="col-span-2 col-start-2 h-1.5 overflow-hidden rounded-full bg-current/20"
                >
                  <span
                    className="block h-full rounded-full bg-current transition-[width] duration-300"
                    style={{ width: `${share}%` }}
                  />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {voters > 0 ? (
        <button
          className="mt-1 min-h-8 text-sm font-semibold underline underline-offset-3"
          onClick={onShowVotes}
        >
          {voters === 1 ? 'One person' : `${voters} people`} voted. See who
        </button>
      ) : (
        <p className="mt-1 text-sm">Nobody has voted yet</p>
      )}
    </div>
  );
}
