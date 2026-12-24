import type { User } from '../lib/types';
import Avatar from './Avatar';

export default function PeopleList({
  users,
  me,
}: {
  users: User[];
  me: string;
}) {
  return (
    <ul className="space-y-1">
      {users.map((user) => (
        <li key={user.username} className="flex items-center gap-3 py-1">
          <span className="relative">
            <Avatar user={user} size={34} />
            <span className="bg-online border-raised absolute right-0 bottom-0 size-2.5 rounded-full border-2 box-content" />
          </span>
          <span className="truncate font-medium">{user.username}</span>
          {user.username === me && (
            <span className="text-soft text-sm">you</span>
          )}
        </li>
      ))}
    </ul>
  );
}
