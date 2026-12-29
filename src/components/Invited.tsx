import { ChevronRight, MailOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useChat } from '../lib/chat';

/** Above your chats: groups that wait for your answer. A number on Activity is easy to miss. */
export default function Invited() {
  const { activity } = useChat();
  const invitations = activity?.items.filter(({ type }) => type === 'invite');
  const [first, ...others] = invitations ?? [];
  if (!first) return null;
  return (
    <Link
      to="/activity"
      state={{ back: 'your chats' }}
      className="bg-tint mb-3 flex items-center gap-3 rounded-2xl px-3.5 py-3 hover:underline"
    >
      <MailOpen size={20} aria-hidden="true" className="text-brand shrink-0" />
      <span className="min-w-0 flex-1 wrap-anywhere">
        {others.length ? (
          `You are invited to ${invitations!.length} groups`
        ) : (
          <>
            {first.from.name} invites you to <strong>{first.title}</strong>
          </>
        )}
      </span>
      <ChevronRight size={18} aria-hidden="true" className="shrink-0" />
    </Link>
  );
}
