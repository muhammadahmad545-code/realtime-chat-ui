import { useState, type FormEvent } from 'react';
import { useChat } from '../lib/chat';
import { atNine, inOneHour, inSentence, timeProblem } from '../lib/dates';
import { preview } from '../lib/messages';
import type { Message } from '../lib/types';
import { useUi } from '../lib/ui';
import Dialog from './Dialog';
import TimeChoice, { useTime } from './TimeChoice';

/** Asks when to come back to a message. */
export default function RemindDialog({
  message,
  onClose,
}: {
  message: Message;
  onClose: () => void;
}) {
  const { call, reminders } = useChat();
  const { attempt } = useUi();
  const now = reminders.find((r) => r.message._id === message._id);
  const choice = useTime(
    () => [
      ['In one hour', inOneHour()],
      ['Tomorrow morning', atNine('tomorrow')],
      ['Next Monday', atNine('monday')],
    ],
    now?.at,
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<unknown>, done: string) => {
    setBusy(true);
    if (await attempt(action, done)) onClose();
    else setBusy(false);
  };
  const save = (event: FormEvent) => {
    event.preventDefault();
    const problem = timeProblem(choice.time);
    if (problem) return setError(problem);
    const at = choice.time.toISOString();
    void run(
      () => call(`/reminders/${message._id}`, { method: 'PUT', body: { at } }),
      `You will be reminded ${inSentence(at)}`,
    );
  };
  return (
    <Dialog
      title={now ? 'Change reminder' : 'Remind me about this'}
      onClose={onClose}
    >
      <form onSubmit={save} noValidate className="space-y-5">
        <blockquote className="border-brand border-l-3 pl-3">
          <span className="block truncate text-sm font-semibold">
            {message.name}
          </span>
          <span dir="auto" className="line-clamp-2 block wrap-anywhere">
            {preview(message)}
          </span>
        </blockquote>
        <TimeChoice choice={choice} hint="Nobody else can see this." />
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <button className="button w-full" disabled={busy}>
          {now ? 'Save' : 'Remind me'}
        </button>
        {now && (
          <button
            type="button"
            className="button-quiet w-full"
            disabled={busy}
            onClick={() =>
              void run(
                () => call(`/reminders/${message._id}`, { method: 'DELETE' }),
                'Reminder removed',
              )
            }
          >
            Remove reminder
          </button>
        )}
      </form>
    </Dialog>
  );
}
