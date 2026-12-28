import { useBlock } from '../../lib/direct';
import type { User } from '../../lib/types';
import { useLoad } from '../../lib/useLoad';
import Avatar from '../Avatar';
import Problem from '../Problem';
import { LoadingRows } from '../States';

/** They cannot write to you or invite you. */
export default function Blocked() {
  const block = useBlock();
  const { data, error, reload } = useLoad<User[]>('/users/me/blocked', {
    events: ['blocked'],
  });
  if (error) return <Problem text={error} onRetry={reload} />;
  if (!data) return <LoadingRows />;
  if (!data.length) {
    return (
      <p className="text-soft">
        Nobody. To block someone, open their contact info or press their picture
        in a group.
      </p>
    );
  }
  return (
    <ul className="space-y-3">
      {data.map((user) => (
        <li key={user.username} className="flex items-center gap-3">
          <Avatar user={user} size={36} />
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate font-medium">{user.name}</span>
            <span className="text-soft block truncate text-sm">
              @{user.username}
            </span>
          </span>
          <button
            className="button-quiet px-3 text-sm"
            aria-label={`Unblock ${user.name}`}
            onClick={() => void block(user, false)}
          >
            Unblock
          </button>
        </li>
      ))}
    </ul>
  );
}
