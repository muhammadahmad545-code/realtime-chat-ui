import { untilTime } from '../lib/dates';
import { RANK } from '../lib/messages';
import type { Member } from '../lib/types';
import Avatar from './Avatar';

/** Who is in a group, the people who run it first. */
export default function MemberList({
  people,
  me,
  most = Infinity,
  onPerson,
}: {
  people: Member[];
  me: string;
  /** Show no more than this many. */
  most?: number;
  onPerson: (username: string) => void;
}) {
  const sorted = people.toSorted(
    (a, b) =>
      RANK[b.role] - RANK[a.role] ||
      a.user.name.localeCompare(b.user.name, undefined, {
        sensitivity: 'base',
      }),
  );
  return (
    <ul>
      {sorted.slice(0, most).map(({ user, role, online, mutedUntil }) => (
        <li key={user.username}>
          <button
            className="hover:bg-field -mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-1.5 text-left"
            onClick={() => onPerson(user.username)}
          >
            <Avatar user={user} size={36} online={online} />
            <span className="min-w-0 flex-1 leading-snug">
              <span className="block truncate font-medium">
                {user.name}
                {user.username === me && (
                  <span className="text-soft font-normal"> (you)</span>
                )}
                {online && <span className="sr-only">, online</span>}
              </span>
              {(mutedUntil || user.status) && (
                <span className="text-soft block truncate text-sm">
                  {mutedUntil
                    ? `Muted until ${untilTime(mutedUntil)}`
                    : user.status}
                </span>
              )}
            </span>
            {role !== 'member' && (
              <span className="text-soft text-sm capitalize">{role}</span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}
