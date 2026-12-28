import { useId, useState, type ReactNode } from 'react';
import type { User } from '../lib/types';
import { useDebounced } from '../lib/useDebounced';
import { useLoad } from '../lib/useLoad';
import Avatar from './Avatar';

/** Finds people by name. What can be done with each of them is up to the caller. */
export default function PeopleSearch({
  label,
  autoFocus,
  suggested = [],
  nobody,
  children,
}: {
  label: string;
  autoFocus?: boolean;
  /** Shown until something is typed. */
  suggested?: User[];
  /** What can be done when nobody has that name. */
  nobody?: ReactNode;
  children: (user: User) => ReactNode;
}) {
  const id = useId();
  const [text, setText] = useState('');
  const query = useDebounced(text.trim());
  const { data, error, current } = useLoad<User[]>(
    query.length > 1 ? `/users?q=${encodeURIComponent(query)}` : null,
  );
  // Not those of the name before: a quick click would choose the wrong person.
  const typed = text.trim();
  const people = typed.length > 1 && typed === query && current ? data : null;
  const suggesting = !typed && suggested.length > 0;
  return (
    <>
      <form onSubmit={(event) => event.preventDefault()} role="search">
        <label className="label" htmlFor={id}>
          {label}
        </label>
        <input
          id={id}
          className="field"
          type="search"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Name or @username"
          autoComplete="off"
          autoCapitalize="none"
          autoFocus={autoFocus}
        />
      </form>
      {error && (
        <p role="alert" className="text-danger py-1 text-sm">
          {error}
        </p>
      )}
      {suggesting && <h3 className="mt-5 font-bold">People you know</h3>}
      <ul
        className="mt-2 space-y-1"
        aria-label={suggesting ? 'People you know' : 'People found'}
      >
        {(suggesting ? suggested : people)?.map((user) => (
          <li
            key={user.username}
            className="relative flex items-center gap-2.5 py-1"
          >
            <Avatar user={user} size={34} />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate font-medium">{user.name}</span>
              <span className="text-soft block truncate text-sm">
                @{user.username}
              </span>
            </span>
            {children(user)}
          </li>
        ))}
      </ul>
      {typed.length < 2 && !suggesting && (
        <p className="text-soft py-1 text-sm">
          Type at least two letters of a name or username.
        </p>
      )}
      {people?.length === 0 && (
        <p role="status" className="text-soft py-1 text-sm">
          Nobody found with that name. They need an account first. {nobody}
        </p>
      )}
    </>
  );
}
