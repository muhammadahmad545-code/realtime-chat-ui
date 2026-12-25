import { useId, useState } from 'react';
import { atHour, momentName, toLocalInput } from '../lib/dates';

type Choice = readonly [name: string, time: Date];

/** A moment to choose: the usual ones as buttons, or any other. */
export function useTime(choices: () => Choice[], start?: string) {
  const [list] = useState(choices);
  const [text, setText] = useState(() =>
    toLocalInput(start ? new Date(start) : list[0]![1]),
  );
  // When the clocks go back, one hour exists twice, and the field cannot say which.
  const exact = list.find(([, date]) => toLocalInput(date) === text);
  return { list, text, setText, time: exact ? exact[1] : new Date(text) };
}

export default function TimeChoice({
  choice: { list, text, setText, time },
  hint = '',
}: {
  choice: ReturnType<typeof useTime>;
  hint?: string;
}) {
  const id = useId();
  return (
    <div>
      <label className="label" htmlFor={id}>
        Date and time
      </label>
      <div className="mb-2 flex flex-wrap gap-2">
        {list.map(([name, date]) => (
          <button
            key={name}
            type="button"
            className={`button-quiet px-3 text-sm ${toLocalInput(date) === text ? 'bg-tint' : ''}`}
            aria-pressed={toLocalInput(date) === text}
            onClick={() => setText(toLocalInput(date))}
          >
            {name}
          </button>
        ))}
      </div>
      <input
        id={id}
        type="datetime-local"
        className="field"
        value={text}
        min={toLocalInput(new Date())}
        max={toLocalInput(atHour(0, 365))}
        onChange={(event) => setText(event.target.value)}
      />
      {!Number.isNaN(time.getTime()) && (
        <p className="text-soft mt-1.5 text-sm">
          {momentName(time.toISOString())}. {hint}
        </p>
      )}
    </div>
  );
}
