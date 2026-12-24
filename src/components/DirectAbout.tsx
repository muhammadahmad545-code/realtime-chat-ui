import { useNavigate } from 'react-router-dom';
import { useChat } from '../lib/chat';
import { longDate } from '../lib/dates';
import { useBlock } from '../lib/direct';
import { GONE } from '../lib/messages';
import type { Profile, RoomDetails, User } from '../lib/types';
import { useUi } from '../lib/ui';
import { useLoad } from '../lib/useLoad';
import { useNotify } from '../lib/useNotify';
import Avatar from './Avatar';
import ListChoices from './ListChoices';
import TimerChoice from './TimerChoice';

/** Who you are writing with, and your choices for this conversation. */
export default function DirectAbout({
  room,
  person,
}: {
  room: RoomDetails;
  person: User;
}) {
  const { call } = useChat();
  const { attempt } = useUi();
  const navigate = useNavigate();
  const block = useBlock();
  const gone = person.username === GONE;
  const { data: profile } = useLoad<Profile>(
    gone ? null : `/users/${encodeURIComponent(person.username)}`,
    { events: ['profile'] },
  );
  const [notify, changeNotify] = useNotify(room);
  const online = room.members.some(
    (m) => m.user.username === person.username && m.online,
  );

  const hide = async () => {
    const hidden = await attempt(
      () => call(`/direct/${room.name}/hide`, { method: 'POST' }),
      'Hidden until one of you writes again',
    );
    if (hidden) navigate('/');
  };

  return (
    <div className="space-y-6">
      <section aria-label="About">
        <Avatar user={person} size={80} online={online} />
        <h3 className="mt-3 text-xl font-bold wrap-anywhere">{person.name}</h3>
        {!gone && <p className="text-soft wrap-anywhere">@{person.username}</p>}
        {person.status && (
          <p dir="auto" className="mt-2 font-medium wrap-anywhere">
            {person.status}
          </p>
        )}
        {profile?.bio && (
          <p dir="auto" className="mt-2 wrap-anywhere whitespace-pre-wrap">
            {profile.bio}
          </p>
        )}
        {profile && (
          <p className="text-soft mt-2 text-sm">
            Here since {longDate(profile.since)}
          </p>
        )}
      </section>
      <ListChoices room={room} />
      {!gone && (
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            className="accent-brand size-5 shrink-0"
            checked={notify === 'off'}
            onChange={(event) =>
              void changeNotify(event.target.checked ? 'off' : 'all')
            }
          />
          <span>
            <span className="block font-semibold">Mute notifications</span>
            <span className="text-soft block text-sm">
              New messages still show in your list.
            </span>
          </span>
        </label>
      )}
      {!gone && !room.blocked && <TimerChoice room={room} />}
      <section className="border-line space-y-2 border-t pt-4">
        <button className="button-quiet w-full" onClick={() => void hide()}>
          Hide this conversation
        </button>
        {!gone && (
          <button
            className={`button-quiet w-full ${room.blocked ? '' : 'text-danger'}`}
            onClick={() => void block(person, !room.blocked)}
          >
            {room.blocked ? 'Unblock' : 'Block'} {person.name}
          </button>
        )}
      </section>
    </div>
  );
}
