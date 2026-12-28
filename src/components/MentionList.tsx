import type { User } from '../lib/types';
import Avatar from './Avatar';

/** The people whose name begins like what is being written after an @. */
export default function MentionList({
  id,
  people,
  chosen,
  onPick,
}: {
  id: string;
  people: User[];
  /** The one that Enter takes. */
  chosen?: User;
  onPick: (user: User) => void;
}) {
  return (
    <ul
      id={id}
      role="listbox"
      aria-label="People to mention"
      className="float absolute bottom-full left-3 z-20 mb-1 w-72 max-w-[calc(100vw-1.5rem)] rounded-xl border p-1 sm:left-5"
    >
      {people.map((user) => (
        <li
          key={user.username}
          id={`${id}-${user.username}`}
          role="option"
          aria-selected={user === chosen}
          className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 ${user === chosen ? 'bg-tint' : 'hover:bg-field'}`}
          // Before the text box loses focus.
          onPointerDown={(event) => {
            event.preventDefault();
            onPick(user);
          }}
        >
          <Avatar user={user} size={28} />
          <span className="truncate font-medium">{user.name}</span>
          <span className="text-soft truncate text-sm">@{user.username}</span>
        </li>
      ))}
    </ul>
  );
}
