import { Ban, Flag, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useChat } from '../lib/chat';
import { longDate, untilTime } from '../lib/dates';
import { useBlock, useOpenDirect } from '../lib/direct';
import { runsOver, titleOf } from '../lib/messages';
import type { Contact, RoomDetails } from '../lib/types';
import { useUi } from '../lib/ui';
import { useLoad } from '../lib/useLoad';
import Dialog from './Dialog';
import GroupsInCommon from './GroupsInCommon';
import PersonPicture from './PersonPicture';
import Problem from './Problem';
import { useReport } from './useReport';

const MUTES = [
  [10, '10 minutes'],
  [60, '1 hour'],
  [24 * 60, '1 day'],
  [7 * 24 * 60, '1 week'],
] as const;

/** Who someone is, and in a group you help run, what you can do about them. */
export default function ProfileCard({
  username,
  room,
  onClose,
}: {
  username: string;
  room: RoomDetails | null;
  onClose: () => void;
}) {
  const { me } = useChat();
  const {
    data: person,
    error,
    reload,
  } = useLoad<Contact>(`/users/${encodeURIComponent(username)}`, {
    events: ['profile', 'blocked'],
  });
  const openDirect = useOpenDirect();
  const block = useBlock();
  const report = useReport();
  // In the conversation with them, these are already there.
  const direct = room?.person?.username === username;
  const member = room?.members.find((m) => m.user.username === username);
  const manage = member && runsOver(room, username) ? member : null;

  return (
    <>
      <Dialog title={person?.name ?? username} onClose={onClose}>
        {error && <Problem text={error} onRetry={reload} />}
        {!person && !error && (
          <p role="status" className="text-soft">
            Loading…
          </p>
        )}
        {person && (
          <>
            <div className="flex items-center gap-4">
              <PersonPicture user={person} size={72} online={member?.online} />
              <div className="min-w-0">
                <p className="text-soft truncate">@{person.username}</p>
                {person.status && (
                  <p className="font-medium wrap-anywhere">{person.status}</p>
                )}
                {member && (member.online || member.role !== 'member') && (
                  <p className="text-soft text-sm">
                    {[
                      member.online && 'Online',
                      member.role === 'owner' && 'Owner of this group',
                      member.role === 'admin' && 'Admin of this group',
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                )}
              </div>
            </div>
            {person.bio && (
              <p dir="auto" className="mt-4 wrap-anywhere whitespace-pre-wrap">
                {person.bio}
              </p>
            )}
            <p className="text-soft mt-4 text-sm">
              Here since {longDate(person.since)}
            </p>
            {username === me.username && (
              <Link
                to="/settings/profile"
                state={{ back: room ? titleOf(room) : 'your chats' }}
                className="button-quiet mt-4"
              >
                Edit your profile
              </Link>
            )}
            {username !== me.username && !direct && (
              <div className="mt-5 flex flex-wrap gap-2">
                {!person.blocked && (
                  <button
                    className="button"
                    onClick={async () => {
                      if (await openDirect(username)) onClose();
                    }}
                  >
                    <MessageCircle size={18} aria-hidden="true" />
                    Message
                  </button>
                )}
                <button
                  className="button-quiet"
                  onClick={() => void block(person, !person.blocked)}
                >
                  <Ban size={18} aria-hidden="true" />
                  {person.blocked ? 'Unblock' : 'Block'}
                </button>
                {report.possible && (
                  <button
                    className="button-quiet"
                    onClick={() => {
                      if (report.isOwner) onClose();
                      report.start({
                        kind: 'person',
                        id: username,
                        name: person.name,
                      });
                    }}
                  >
                    <Flag size={18} aria-hidden="true" />
                    {report.isOwner ? report.textFor('') : 'Report'}
                  </button>
                )}
              </div>
            )}
            {username !== me.username && person.groups.length > 0 && (
              <div className="mt-6">
                <GroupsInCommon groups={person.groups} onOpen={onClose} />
              </div>
            )}
          </>
        )}
        {manage && room && (
          <Manage
            room={room}
            username={username}
            name={member!.user.name}
            role={manage.role}
            mutedUntil={manage.mutedUntil}
            onDone={onClose}
          />
        )}
      </Dialog>
      {report.dialog}
    </>
  );
}

function Manage({
  room,
  username,
  name,
  role,
  mutedUntil,
  onDone,
}: {
  room: RoomDetails;
  username: string;
  name: string;
  role: 'member' | 'admin' | 'owner';
  mutedUntil: string | null;
  onDone: () => void;
}) {
  const { call } = useChat();
  const { attempt, confirm } = useUi();
  const [minutes, setMinutes] = useState(0);
  const path = `/rooms/${room.name}/members/${encodeURIComponent(username)}`;
  const change = (body: object, done: string) =>
    attempt(() => call(path, { method: 'PATCH', body }), done);

  const remove = async (ban: boolean) => {
    const yes = await confirm({
      title: ban ? `Ban ${name}?` : `Remove ${name}?`,
      text: ban
        ? `They are removed from ${titleOf(room)} and cannot come back until you allow it again in the group settings.`
        : room.visibility === 'public'
          ? `They are removed from ${titleOf(room)}, but can join again because the group is public.`
          : `They are removed from ${titleOf(room)} and need a new invitation to come back.`,
      action: ban ? 'Ban' : 'Remove',
      danger: true,
    });
    if (!yes) return;
    if (
      await attempt(
        () => call(`${path}?ban=${ban}`, { method: 'DELETE' }),
        ban ? `${name} is banned` : `${name} was removed`,
      )
    ) {
      onDone();
    }
  };
  const handOver = async () => {
    const yes = await confirm({
      title: `Make ${name} the owner?`,
      text: `They will control ${titleOf(room)}, and you will be an admin. Only they can make you the owner again.`,
      action: 'Make owner',
      danger: true,
    });
    if (!yes) return;
    if (
      await attempt(
        () =>
          call(`/rooms/${room.name}/owner`, {
            method: 'POST',
            body: { username },
          }),
        `${name} is now the owner`,
      )
    ) {
      onDone();
    }
  };

  return (
    <section
      aria-label={`Manage ${name}`}
      className="border-line mt-5 border-t pt-4"
    >
      <h3 className="mb-1 font-bold">In {titleOf(room)}</h3>
      {mutedUntil ? (
        <div className="flex items-center justify-between gap-2 py-1">
          <span>Muted until {untilTime(mutedUntil)}</span>
          <button
            className="button-quiet"
            onClick={() =>
              change({ muteMinutes: 0 }, `${name} can write again`)
            }
          >
            Unmute
          </button>
        </div>
      ) : (
        <label className="flex items-center justify-between gap-3 py-1">
          <span>Mute, so they can read but not write</span>
          <select
            className="field w-auto shrink-0"
            value={minutes}
            onChange={(event) => setMinutes(Number(event.target.value))}
          >
            <option value={0} disabled>
              For…
            </option>
            {MUTES.map(([minutes, text]) => (
              <option key={minutes} value={minutes}>
                {text}
              </option>
            ))}
          </select>
        </label>
      )}
      {!mutedUntil && minutes > 0 && (
        <button
          className="button my-2 w-full"
          onClick={async () => {
            const done = await change(
              { muteMinutes: minutes },
              `${name} is muted`,
            );
            if (done) setMinutes(0);
          }}
        >
          Mute {name}
        </button>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {room.role === 'owner' && (
          <>
            <button
              className="button-quiet"
              onClick={() =>
                role === 'admin'
                  ? change({ role: 'member' }, `${name} is no longer an admin`)
                  : change({ role: 'admin' }, `${name} is now an admin`)
              }
            >
              {role === 'admin' ? 'Remove as admin' : 'Make admin'}
            </button>
            <button className="button-quiet" onClick={() => void handOver()}>
              Make owner
            </button>
          </>
        )}
        <button
          className="button-quiet text-danger"
          onClick={() => void remove(false)}
        >
          Remove
        </button>
        <button
          className="button-quiet text-danger"
          onClick={() => void remove(true)}
        >
          Ban
        </button>
      </div>
    </section>
  );
}
