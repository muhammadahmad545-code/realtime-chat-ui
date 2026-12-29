import { useState, type FormEvent } from 'react';
import { useChat } from '../lib/chat';
import { useSafeClose, useUi } from '../lib/ui';
import Dialog from './Dialog';

/** Asks what is wrong and sends it. */
export default function ReportForm({
  title,
  text,
  question,
  path,
  sent,
  onClose,
}: {
  title: string;
  /** Who sees the report. */
  text: string;
  question: string;
  path: string;
  /** What to say when it worked. */
  sent: string;
  onClose: () => void;
}) {
  const { call } = useChat();
  const { attempt } = useUi();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const close = useSafeClose(!!reason.trim(), onClose);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const done = await attempt(
      () => call(path, { method: 'POST', body: { reason } }),
      sent,
    );
    if (done) onClose();
    else setBusy(false);
  };

  return (
    <Dialog title={title} onClose={() => void close()}>
      <form onSubmit={submit}>
        <p className="text-soft mb-4">{text}</p>
        <label className="label" htmlFor="reason">
          {question} <span className="text-soft font-normal">Optional</span>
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
