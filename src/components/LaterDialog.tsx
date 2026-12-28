import { useId, useState, type FormEvent } from 'react';
import { atNine, inOneHour, timeProblem } from '../lib/dates';
import { isBlank } from '../lib/messages';
import { useSafeClose } from '../lib/ui';
import Dialog from './Dialog';
import TimeChoice, { useTime } from './TimeChoice';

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
  const choice = useTime(
    () => [
      ['In one hour', inOneHour()],
      ['Tomorrow morning', atNine('tomorrow')],
      ['Next Monday', atNine('monday')],
    ],
    sendAt,
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const close = useSafeClose(text !== before, onClose);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (isBlank(text)) return setError('Write a message.');
    const problem = timeProblem(choice.time);
    if (problem) {
      return setError(problem);
    }
    setError('');
    setBusy(true);
    if (await onSave(text.trim(), choice.time.toISOString())) onClose();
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
        <TimeChoice
          choice={choice}
          hint="It will be sent even if you are offline."
        />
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
