import { useId, useState, type FormEvent } from 'react';
import { atHour, isAhead, timeProblem } from '../lib/dates';
import { isBlank } from '../lib/messages';
import type { NewEvent } from '../lib/types';
import { useSafeClose } from '../lib/ui';
import Dialog from './Dialog';
import TimeChoice, { useTime } from './TimeChoice';

const LENGTHS = [
  [0, 'Not sure yet'],
  [30, '30 minutes'],
  [60, '1 hour'],
  [120, '2 hours'],
  [180, '3 hours'],
  [360, '6 hours'],
  [24 * 60, 'A whole day'],
] as const;

/** Plans something to meet for. */
export default function EventDialog({
  title,
  direct,
  onClose,
  onCreate,
}: {
  /** Where it is sent to: a room, or the other person. */
  title: string;
  direct: boolean;
  onClose: () => void;
  onCreate: (name: string, event: NewEvent) => void;
}) {
  const id = useId();
  const [name, setName] = useState('');
  const [place, setPlace] = useState('');
  const [minutes, setMinutes] = useState(0);
  const [error, setError] = useState('');
  const choice = useTime(() =>
    (
      [
        ['This evening', atHour(19, 0)],
        ['Tomorrow evening', atHour(19, 1)],
        ['On Saturday', atHour(12, (6 - new Date().getDay() + 7) % 7 || 7)],
      ] as const
    ).filter(([, time]) => isAhead(time)),
  );
  const close = useSafeClose(!!name || !!place, onClose);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isBlank(name)) return setError('Give the event a name.');
    const problem = timeProblem(choice.time);
    if (problem) return setError(problem);
    onCreate(name.trim(), {
      startsAt: choice.time.toISOString(),
      endsAt: minutes
        ? new Date(choice.time.getTime() + minutes * 60_000).toISOString()
        : null,
      place: place.trim(),
    });
    onClose();
  };
  return (
    <Dialog title="New event" onClose={() => void close()}>
      <form onSubmit={submit} noValidate className="space-y-5">
        <div>
          <label className="label" htmlFor={`${id}-name`}>
            What is it?
          </label>
          <input
            id={`${id}-name`}
            className="field"
            dir="auto"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Dinner, match, study group…"
            maxLength={120}
            autoComplete="off"
            autoFocus
          />
        </div>
        <TimeChoice choice={choice} />
        <div>
          <label className="label" htmlFor={`${id}-length`}>
            How long does it take?
          </label>
          <select
            id={`${id}-length`}
            className="field"
            value={minutes}
            onChange={(event) => setMinutes(Number(event.target.value))}
          >
            {LENGTHS.map(([length, words]) => (
              <option key={length} value={length}>
                {words}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor={`${id}-place`}>
            Place or link{' '}
            <span className="text-soft font-normal">(not required)</span>
          </label>
          <input
            id={`${id}-place`}
            className="field"
            dir="auto"
            value={place}
            onChange={(event) => setPlace(event.target.value)}
            placeholder="Address, map link or call link"
            maxLength={500}
            autoComplete="off"
          />
        </div>
        <p className="text-soft text-sm">
          {direct ? `You and ${title}` : `Everyone in ${title}`} can answer and
          see who comes. Those who come are reminded half an hour before.
        </p>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <button className="button w-full">Send event</button>
      </form>
    </Dialog>
  );
}
