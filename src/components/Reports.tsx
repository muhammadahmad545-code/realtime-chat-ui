import { useChat } from '../lib/chat';
import { timeAgo } from '../lib/dates';
import { plainText } from '../lib/messages';
import { useUi } from '../lib/ui';
import { useLoad } from '../lib/useLoad';
import Problem from './Problem';

interface Report {
  _id: string;
  messageId: string;
  from: string;
  author: string;
  text: string;
  reason: string;
  createdAt: string;
}

/** What members reported, for the people who run the group. */
export default function Reports({
  room,
  onJump,
}: {
  room: string;
  onJump: (id: string) => void;
}) {
  const { call } = useChat();
  const { attempt } = useUi();
  const { data, error, reload } = useLoad<Report[]>(`/rooms/${room}/reports`, {
    events: ['reports'],
  });

  if (error) return <Problem text={error} onRetry={reload} />;
  // Most groups never have one.
  if (!data?.length) return null;
  return (
    <section aria-label="Reports">
      <h3 className="mb-2 text-lg font-bold">
        {data.length === 1 ? 'One report' : `${data.length} reports`} to look at
      </h3>
      <ul className="space-y-3">
        {data.map((report) => (
          <li key={report._id} className="border-line rounded-xl border p-3">
            <p className="text-soft text-sm">
              @{report.from} about @{report.author},{' '}
              {timeAgo(report.createdAt).toLowerCase()}
            </p>
            <p dir="auto" className="mt-1 line-clamp-4 wrap-anywhere">
              {plainText(report.text)}
            </p>
            {report.reason && (
              <p className="mt-1 text-sm wrap-anywhere">
                <span className="font-semibold">Reason:</span> {report.reason}
              </p>
            )}
            <div className="mt-2 flex gap-2">
              <button
                className="button-quiet px-3 text-sm"
                onClick={() => onJump(report.messageId)}
              >
                Show message
              </button>
              <button
                className="button-quiet px-3 text-sm"
                onClick={async () => {
                  const done = await attempt(
                    () =>
                      call(`/rooms/${room}/reports/${report._id}`, {
                        method: 'DELETE',
                      }),
                    'Report closed',
                  );
                  if (done) reload();
                }}
              >
                Close report
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
