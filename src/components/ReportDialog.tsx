import { useState, type FormEvent } from 'react';
import { useChat } from '../lib/chat';
import type { Message } from '../lib/types';
import { useUi } from '../lib/ui';
import Dialog from './Dialog';

export default function ReportDialog({
  message,
  onClose,
}: {
  message: Message;
  onClose: () => void;
}) {
  const { call } = useChat();
  const { attempt } = useUi();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const sent = await attempt(
      () =>
        call(`/chat/messages/${message._id}/report`, {
          method: 'POST',
          body: { reason },
        }),
      'Reported to the people who run this room',
    );
    if (sent) onClose();
    else setBusy(false);
  };

  return (
    <Dialog title="Report this message" onClose={onClose}>
      <form onSubmit={submit}>
        <p className="text-soft mb-4">
          The owner and admins of #{message.room} will see the message and your
          name. {message.name} is not told who reported it.
        </p>
        <label className="label" htmlFor="reason">
          What is wrong with it?{' '}
          <span className="text-soft font-normal">Optional</span>
        </label>
        <textarea
          id="reason"
          className="field"
          rows={3}
          maxLength={300}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        <button className="button mt-5 w-full" disabled={busy}>
          Send report
        </button>
      </form>
    </Dialog>
  );
}
