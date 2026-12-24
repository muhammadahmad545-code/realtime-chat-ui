import { Copy, RefreshCw } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useChat } from '../lib/chat';
import type { RoomDetails, User } from '../lib/types';
import { useCopy, useUi } from '../lib/ui';
import { useDebounced } from '../lib/useDebounced';
import { useLoad } from '../lib/useLoad';
import Avatar from './Avatar';

/** Find someone and invite them; the people who run the room also get a link. */
export default function InviteSection({ room }: { room: RoomDetails }) {
  const { call } = useChat();
  const { attempt } = useUi();
  const [text, setText] = useState('');
  const query = useDebounced(text.trim());
  const { data } = useLoad<User[]>(
    query.length > 1 ? `/users?q=${encodeURIComponent(query)}` : null,
  );
  const [invited, setInvited] = useState<string[]>([]);
  const here = new Set(room.members.map((m) => m.user.username));
  const people = text.trim().length > 1 ? data : null;

  const invite = async (user: User) => {
    const sent = await attempt(
      () =>
        call(`/rooms/${room.name}/invitations`, {
          method: 'POST',
          body: { username: user.username },
        }),
      `${user.name} is invited`,
    );
    if (sent) setInvited((list) => [...list, user.username]);
  };

  return (
    <section aria-label="Invite people">
      <form
        onSubmit={(event: FormEvent) => event.preventDefault()}
        role="search"
      >
        <label className="label" htmlFor="invite">
          Invite someone
        </label>
        <input
          id="invite"
          className="field"
          type="search"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Name or username"
          autoComplete="off"
          autoCapitalize="none"
        />
      </form>
      <ul className="mt-2 space-y-1" aria-label="People found">
        {people?.map((user) => (
          <li key={user.username} className="flex items-center gap-2.5 py-1">
            <Avatar user={user} size={34} />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate font-medium">{user.name}</span>
              <span className="text-soft block truncate text-sm">
                @{user.username}
              </span>
            </span>
            {here.has(user.username) ? (
              <span className="text-soft text-sm">Is here</span>
            ) : invited.includes(user.username) ? (
              <span className="text-soft text-sm">Invited</span>
            ) : (
              <button
                className="button-quiet px-3 text-sm"
                onClick={() => void invite(user)}
                aria-label={`Invite ${user.name}`}
              >
                Invite
              </button>
            )}
          </li>
        ))}
      </ul>
      {people?.length === 0 && (
        <p className="text-soft py-1 text-sm">
          Nobody found with that name. They need an account first.
        </p>
      )}
      {room.role !== 'member' && <InviteLink room={room.name} />}
    </section>
  );
}

function InviteLink({ room }: { room: string }) {
  const { call } = useChat();
  const { attempt, confirm } = useUi();
  const copy = useCopy();
  const { data, error, reload } = useLoad<{ code: string }>(
    `/rooms/${room}/invite`,
  );
  const link = data ? `${location.origin}/invite/${data.code}` : '';

  const renew = async () => {
    const yes = await confirm({
      title: 'Make a new link?',
      text: 'The old link stops working for everyone who has it.',
      action: 'Make new link',
    });
    if (!yes) return;
    const done = await attempt(
      () => call(`/rooms/${room}/invite`, { method: 'POST' }),
      'The old link no longer works',
    );
    if (done) reload();
  };

  return (
    <div className="mt-5">
      <label className="label" htmlFor="invite-link">
        Invitation link
      </label>
      <div className="flex gap-1">
        <input
          id="invite-link"
          className="field min-w-0 text-sm"
          readOnly
          value={error || link}
          onFocus={(event) => event.target.select()}
        />
        <button
          className="icon-button"
          onClick={() => void copy(link, 'Link copied')}
          disabled={!link}
          aria-label="Copy link"
          title="Copy link"
        >
          <Copy size={19} />
        </button>
        <button
          className="icon-button"
          onClick={() => void renew()}
          disabled={!link}
          aria-label="Make a new link"
          title="Make a new link"
        >
          <RefreshCw size={19} />
        </button>
      </div>
      <p className="text-soft mt-1.5 text-sm">
        Anyone with an account and this link can join.
      </p>
    </div>
  );
}
