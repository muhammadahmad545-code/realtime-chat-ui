import { BellOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useChat } from '../lib/chat';
import { momentName } from '../lib/dates';
import { preview, titleOf } from '../lib/messages';
import { useUi } from '../lib/ui';

/** Messages you want to be told about again. */
export default function ReminderList() {
  const { call, reminders } = useChat();
  const { attempt } = useUi();
  return (
    <ul aria-label="Reminders" className="card-list">
      {reminders.map(({ at, message, room }) => (
        <li key={message._id} className="relative flex items-start gap-3.5">
          <div className="min-w-0 flex-1">
            <p className="text-soft text-sm">
              <Link
                className="text-ink font-semibold after:absolute after:inset-0"
                to={`/chat/${room.name}`}
                state={{ came: true, jump: message._id }}
              >
                {titleOf(room)}
              </Link>
              , {momentName(at)}
            </p>
            <p dir="auto" className="line-clamp-2 wrap-anywhere">
              {message.name}: {preview(message)}
            </p>
          </div>
          <button
            className="icon-button relative z-10"
            aria-label={`Remove the reminder for the message from ${message.name}`}
            data-tip="Remove the reminder"
            onClick={() =>
              void attempt(
                () => call(`/reminders/${message._id}`, { method: 'DELETE' }),
                'Reminder removed',
                () =>
                  attempt(() =>
                    call(`/reminders/${message._id}`, {
                      method: 'PUT',
                      body: { at },
                    }),
                  ),
              )
            }
          >
            <BellOff size={20} />
          </button>
        </li>
      ))}
    </ul>
  );
}
