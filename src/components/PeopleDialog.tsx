import type { Member, User } from '../lib/types';
import Avatar from './Avatar';
import Dialog from './Dialog';

export interface Group {
  title: string;
  usernames: string[];
}

/** Lists of people: who reacted, who has seen a message, who voted for what. */
export default function PeopleDialog({
  title,
  groups,
  empty,
  members,
  onPerson,
  onClose,
}: {
  title: string;
  groups: Group[];
  /** What to say when there is nobody at all. */
  empty: string;
  members: Member[];
  onPerson: (username: string) => void;
  onClose: () => void;
}) {
  const people = new Map(members.map(({ user }) => [user.username, user]));
  // Someone who has left the group since.
  const personOf = (username: string): User =>
    people.get(username) ?? {
      username,
      name: username,
      avatar: null,
      status: '',
    };
  const filled = groups.filter((group) => group.usernames.length);
  return (
    <Dialog title={title} onClose={onClose}>
      {!filled.length && <p className="text-soft">{empty}</p>}
      <div className="max-h-[60dvh] space-y-5 overflow-y-auto">
        {filled.map((group) => (
          <section key={group.title} aria-label={group.title}>
            <h3 className="mb-1.5 font-bold wrap-anywhere">
              {group.title}{' '}
              <span className="text-soft font-sans font-medium tabular-nums">
                {group.usernames.length}
              </span>
            </h3>
            <ul>
              {group.usernames.map(personOf).map((user) => (
                <li key={user.username}>
                  <button
                    className="hover:bg-field flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left"
                    onClick={() => {
                      onClose();
                      onPerson(user.username);
                    }}
                  >
                    <Avatar user={user} size={32} />
                    <span className="truncate font-medium">{user.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Dialog>
  );
}
