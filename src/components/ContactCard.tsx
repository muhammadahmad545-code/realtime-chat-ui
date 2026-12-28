import { MessageCircle } from 'lucide-react';
import { useOpenDirect } from '../lib/direct';
import { GONE } from '../lib/messages';
import type { User } from '../lib/types';
import Avatar from './Avatar';

/** Somebody to get to know, with a button to write to them. */
export default function ContactCard({
  person,
  me,
  onProfile,
}: {
  person: User;
  me: string;
  onProfile: (username: string) => void;
}) {
  const openDirect = useOpenDirect();
  const gone = person.username === GONE;
  return (
    <div className="w-72 max-w-full p-3">
      <button
        className="flex w-full items-center gap-3 rounded-xl p-0.5 text-left enabled:hover:bg-current/8"
        aria-label={`About ${person.name}`}
        disabled={gone}
        onClick={() => onProfile(person.username)}
      >
        <Avatar user={person} size={48} />
        <span className="min-w-0 leading-tight">
          <span className="block font-semibold wrap-anywhere">
            {person.name}
          </span>
          {!gone && (
            <span className="block truncate text-sm">@{person.username}</span>
          )}
        </span>
      </button>
      {!gone && person.username !== me && (
        <button
          className="card-button mt-3 w-full"
          onClick={() => void openDirect(person.username)}
        >
          <MessageCircle size={16} aria-hidden="true" /> Message
        </button>
      )}
    </div>
  );
}
