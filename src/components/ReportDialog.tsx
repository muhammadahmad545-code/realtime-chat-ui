import { useState, type FormEvent } from 'react';
import { useChat } from '../lib/chat';
import { listNames, titleOf } from '../lib/messages';
import type { Message, RoomDetails } from '../lib/types';
import { useSafeClose, useUi } from '../lib/ui';
import Dialog from './Dialog';

export default function ReportDialog({
  message,
  room,
  onClose,
}: {
  message: Message;
  room: RoomDetails;
  onClose: () => void;
}) {
  const { me, call } = useChat();
  const { attempt } = useUi();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const close = useSafeClose(!!reason.trim(), onClose);

  const others = room.members.filter(
    ({ user, role }) =>
      role !== 'member' &&
      user.username !== me.username &&
      user.username !== message.sender,
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const sent = await attempt(
      () =>
        call(`/chat/messages/${message._id}/report`, {
          method: 'POST',
          body: { reason },
        }),
      'Reported to the people who run this group',
    );
    if (sent) onClose();
    else setBusy(false);
  };

  return (
    <Dialog title="Report this message" onClose={() => void close()}>
      <form onSubmit={submit}>
        <p className="text-soft mb-4">
          {others.length > 0
            ? `${listNames(others.map(({ user }) => user.name))} will see the message and your name. ${message.name} is not told about the report.`
            : `Only ${message.name} runs ${titleOf(room)}, so this report goes to them and they see your name. You can also block them or leave the group.`}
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
