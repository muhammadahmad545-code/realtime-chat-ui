import { MailOpen } from 'lucide-react';
import { useChat } from '../lib/chat';
import NewsLink from './NewsLink';

/** Groups that wait for your answer. */
export default function Invited() {
  const { activity } = useChat();
  const invitations =
    activity?.items.filter(({ type }) => type === 'invite') ?? [];
  const [first] = invitations;
  if (!first) return null;
  return (
    <NewsLink Icon={MailOpen} to="/activity">
      {invitations.length > 1 ? (
        `You are invited to ${invitations.length} groups`
      ) : (
        <>
          {first.from.name} invites you to <strong>{first.title}</strong>
        </>
      )}
    </NewsLink>
  );
}
