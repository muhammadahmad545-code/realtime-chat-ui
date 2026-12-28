import type { ComponentProps } from 'react';
import { useChat } from '../lib/chat';
import { isUnseen } from '../lib/statuses';
import Avatar from './Avatar';

/** Someone's picture, with a ring around it while they have a status. */
export default function StatusAvatar({
  size = 40,
  ...props
}: ComponentProps<typeof Avatar>) {
  const { statuses } = useChat();
  const theirs = statuses.find(
    ({ user }) => user.username === props.user.username,
  );
  if (!theirs) return <Avatar {...props} size={size} />;
  const fresh = !theirs.mine && isUnseen(theirs);
  return (
    <span
      className={`status-ring ${fresh ? 'status-ring-new' : ''}`}
      style={{ width: size, height: size }}
    >
      {/* The ring takes its room from the picture, so nothing around it moves. */}
      <Avatar {...props} size={size - Math.max(6, Math.round(size * 0.14))} />
      <span className="sr-only">{fresh ? 'New status' : 'Has a status'}</span>
    </span>
  );
}
