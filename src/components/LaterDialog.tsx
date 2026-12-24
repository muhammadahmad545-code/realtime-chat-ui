import { useId, useState, type FormEvent } from 'react';
import {
  atNine,
  inOneHour,
  isAhead,
  momentName,
  toLocalInput,
} from '../lib/dates';
import { isBlank } from '../lib/messages';
import { useSafeClose } from '../lib/ui';
import Dialog from './Dialog';

/** Writes a message for a later time, or changes one that waits. */
export default function LaterDialog({
  title,
  text: before,
  sendAt,
  action,
  note,
  onClose,
  onSave,
}: {
  /** Who it is for. */
  title: string;
  text: string;
  sendAt?: string;
  action: string;
  /** What does not go with it. */
  note?: string;
  onClose: () => void;
  /** True when it worked, which closes the dialog. */
  onSave: (content: string, sendAt: string) => Promise<boolean>;
}) {
  const id = useId();
  const [text, setText] = useState(before);
  const [choices] = useState(() => [
    ['In one hour', inOneHour()] as const,
    ['Tomorrow morning', atNine('tomorrow')] as const,
    ['Next Monday', atNine('monday')] as const,
  ]);
  const [time, setTime] = useState(() =>
    toLocalInput(sendAt ? new Date(sendAt) : choices[0]![1]),
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const close = useSafeClose(text !== before, onClose);
  // When the clocks go back, one hour exists twice, and the field cannot say which.
  const exact = choices.find(([, date]) => toLocalInput(date) === time);
  const chosen = exact ? exact[1] : new Date(time);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (isBlank(text)) return setError('Write a message.');
    if (!isAhead(chosen)) {
      return setError('Choose a time in the future.');
    }
    setError('');
    setBusy(true);
    if (await onSave(text.trim(), chosen.toISOString())) onClose();
    else setBusy(false);
  };

  return (
    <Dialog title={`Send to ${title} later`} onClose={() => void close()}>
      <form
        onSubmit={(event) => void submit(event)}
        // The message below says it better than the browser.
        noValidate
        className="space-y-5"
      >
        <div>
          <label className="label" htmlFor={`${id}-text`}>
            Message
          </label>
          <textarea
            id={`${id}-text`}
            className="field"
            dir="auto"
            rows={3}
            maxLength={2000}
            value={text}
            onChange={(event) => setText(event.target.value)}
            autoFocus
          />
          {note && <p className="text-soft mt-1.5 text-sm">{note}</p>}
        </div>
        <div>
          <label className="label" htmlFor={`${id}-time`}>
            Date and time
          </label>
          <div className="mb-2 flex flex-wrap gap-2">
            {choices.map(([name, date]) => (
              <button
                key={name}
                type="button"
                className={`button-quiet px-3 text-sm ${toLocalInput(date) === time ? 'bg-tint' : ''}`}
                aria-pressed={toLocalInput(date) === time}
                onClick={() => setTime(toLocalInput(date))}
              >
                {name}
              </button>
            ))}
          </div>
          <input
            id={`${id}-time`}
            type="datetime-local"
            className="field"
            value={time}
            min={toLocalInput(new Date())}
            onChange={(event) => setTime(event.target.value)}
          />
          {!Number.isNaN(chosen.getTime()) && (
            <p className="text-soft mt-1.5 text-sm">
              {momentName(chosen.toISOString())}. You do not need to be online
              then.
            </p>
          )}
        </div>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <button className="button w-full" disabled={busy}>
          {action}
        </button>
      </form>
    </Dialog>
  );
}
