import { useId, useState, type ReactNode } from 'react';
import type { User } from '../lib/types';
import { useSearch } from '../lib/useSearch';
import Avatar from './Avatar';
import FormError from './FormError';

/** Finds people by name. What can be done with each of them is up to the caller. */
export default function PeopleSearch({
  label,
  autoFocus,
  suggested = [],
  alone,
  nobody,
  children,
}: {
  label: string;
  autoFocus?: boolean;
  /** Shown until something is typed. */
  suggested?: User[];
  /** They know nobody here yet, so the suggestions are only themselves. */
  alone?: boolean;
  /** What can be done when nobody has that name. */
  nobody?: ReactNode;
  children: (user: User) => ReactNode;
}) {
  const id = useId();
  const [text, setText] = useState('');
  const {
    found: people,
    tooShort,
    error,
  } = useSearch<User>(text, (query) => `/users?q=${query}`);
  const suggesting = !text.trim() && suggested.length > 0;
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
      <FormError text={error} className="py-1 text-sm" />
      {suggesting && alone && (
        <p className="text-soft mt-3 text-sm">
          You do not know anybody here yet. Type a name, or bring someone along.{' '}
          {nobody}
        </p>
      )}
      {suggesting && !alone && (
        <h3 className="mt-5 font-bold">People you know</h3>
      )}
      <ul
        className="mt-2 space-y-1"
        aria-label={
          !suggesting ? 'People found' : alone ? 'You' : 'People you know'
        }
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
      {tooShort && !suggesting && (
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
