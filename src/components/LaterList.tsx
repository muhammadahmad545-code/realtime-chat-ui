import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useChat } from '../lib/chat';
import { inSentence, momentName } from '../lib/dates';
import { plainText, sentence, titleOf } from '../lib/messages';
import type { LaterMessage } from '../lib/types';
import { useUi } from '../lib/ui';
import LaterDialog from './LaterDialog';

/** Messages that wait to be sent, and what can be done with them. */
export default function LaterList({
  items,
  showRoom,
}: {
  items: LaterMessage[];
  showRoom?: boolean;
}) {
  const { call } = useChat();
  const { attempt, confirm } = useUi();
  const [editing, setEditing] = useState<LaterMessage | null>(null);
  const [busy, setBusy] = useState('');
  const act = async (id: string, action: () => Promise<boolean>) => {
    setBusy(id);
    await action();
    setBusy('');
  };
  const sendNow = ({ _id }: LaterMessage) =>
    act(_id, () =>
      attempt(() => call(`/later/${_id}/send`, { method: 'POST' }), 'Sent'),
    );
  const remove = async ({ _id }: LaterMessage) => {
    const yes = await confirm({
      title: 'Delete this message?',
      text: 'It is not sent, and nobody else has seen it.',
      action: 'Delete',
      danger: true,
    });
    if (!yes) return;
    await act(_id, () =>
      attempt(() => call(`/later/${_id}`, { method: 'DELETE' }), 'Deleted'),
    );
  };

  return (
    <>
      {/* Without a list there may still be one that is being changed. */}
      <ul
        aria-label="Messages for later"
        hidden={!items.length}
        className="divide-line divide-y"
      >
        {items.map((item) => (
          <li key={item._id} className="py-3 first:pt-0">
            <p className="text-soft text-sm">
              {showRoom && (
                <>
                  <Link
                    className="text-ink font-semibold hover:underline"
                    to={`/chat/${item.room.name}`}
                    state={{ came: true }}
                  >
                    {titleOf(item.room)}
                  </Link>
                  {', '}
                </>
              )}
              {momentName(item.sendAt)}
            </p>
            <p dir="auto" className="line-clamp-4 wrap-anywhere">
              {plainText(item.content)}
            </p>
            {item.problem && (
              <p className="text-danger mt-1 text-sm">
                Not sent. {sentence(item.problem)} Choose a new time to try
                again.
              </p>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                className="button-quiet px-3 text-sm"
                disabled={busy === item._id}
                onClick={() => void sendNow(item)}
              >
                Send now
              </button>
              <button
                className="button-quiet px-3 text-sm"
                onClick={() => setEditing(item)}
              >
                Change
              </button>
              <button
                className="button-quiet text-danger px-3 text-sm"
                disabled={busy === item._id}
                onClick={() => void remove(item)}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
      {editing && (
        <LaterDialog
          title={titleOf(editing.room)}
          text={editing.content}
          sendAt={editing.sendAt}
          action="Save"
          onClose={() => setEditing(null)}
          onSave={(content, sendAt) =>
            attempt(
              () =>
                call(`/later/${editing._id}`, {
                  method: 'PATCH',
                  body: { content, sendAt },
                }),
              `Goes out ${inSentence(sendAt)}`,
            )
          }
        />
      )}
    </>
  );
}
