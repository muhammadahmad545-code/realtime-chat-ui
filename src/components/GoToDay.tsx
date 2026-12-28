import { useId, useState } from 'react';
import { atHour, dayName, toLocalInput } from '../lib/dates';
import Dialog from './Dialog';

const BEGINNING = 'The beginning';
const dayOf = (date: Date) => toLocalInput(date).slice(0, 10);

/** Chooses a day of the conversation to look at. */
export default function GoToDay({
  since,
  onClose,
  onGo,
}: {
  /** When the chat began. */
  since: string;
  onClose: () => void;
  /** `begin`: from its first message, whichever day that was. */
  onGo: (day: Date, begin: boolean) => void;
}) {
  const id = useId();
  const first = dayOf(new Date(since));
  const today = dayOf(new Date());
  const [text, setText] = useState(today);
  const [error, setError] = useState('');
  const choices = (
    [
      ['Yesterday', dayOf(atHour(0, -1))],
      ['A week ago', dayOf(atHour(0, -7))],
      ['A month ago', dayOf(atHour(0, -30))],
      [BEGINNING, first],
    ] as const
  ).filter(([, day]) => day >= first);
  const go = (day: string, begin = false) => {
    // The hour makes it a day here, not in Greenwich.
    const date = new Date(`${day}T00:00`);
    if (Number.isNaN(date.getTime())) return setError('Choose a day.');
    if (day > today) return setError('This day is still to come.');
    onClose();
    onGo(date, begin);
  };
  return (
    <Dialog title="Go to a day" onClose={onClose}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          go(text);
        }}
      >
        <div className="mb-5 flex flex-wrap gap-2">
          {choices.map(([name, day]) => (
            <button
              key={name}
              type="button"
              className="button-quiet px-3.5 text-sm"
              onClick={() => go(day, name === BEGINNING)}
            >
              {name}
            </button>
          ))}
        </div>
        <label className="label" htmlFor={id}>
          Another day
        </label>
        <input
          id={id}
          type="date"
          className="field"
          value={text}
          min={first}
          max={today}
          onChange={(event) => setText(event.target.value)}
        />
        <p className="text-soft mt-1.5 text-sm">
          The chat began{' '}
          {dayName(since).replace(/^(To|Yes)/, (w) => w.toLowerCase())}.
        </p>
        {error && (
          <p role="alert" className="text-danger mt-2">
            {error}
          </p>
        )}
        <button className="button mt-5 w-full">Show this day</button>
      </form>
    </Dialog>
  );
}
