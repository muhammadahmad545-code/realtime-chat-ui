import { useState, type FormEvent } from 'react';
import { useChat } from '../lib/chat';
import { longDate } from '../lib/dates';
import type { Notify, RoomDetails, User } from '../lib/types';
import { useUi } from '../lib/ui';
import { useDraft } from '../lib/useDraft';
import { useLoad } from '../lib/useLoad';
import { CapacityField } from './CreateRoomDialog';
import IconPicker from './IconPicker';
import ListChoices from './ListChoices';
import { Reports } from './RoomPanel';
import RoomTile from './RoomTile';
import SaveBar from './SaveBar';
import TimerChoice from './TimerChoice';
import VisibilityPicker from './VisibilityPicker';

const NOTIFY: [Notify, string][] = [
  ['all', 'Every message'],
  ['mentions', 'Only mentions and answers'],
  ['off', 'Nothing'],
];

/** The facts about a room, your own choices for it, and for its staff the controls. */
export default function RoomSettings({
  room,
  onJump,
}: {
  room: RoomDetails;
  onJump: (id: string) => void;
}) {
  const { call, loadRooms } = useChat();
  const { attempt, confirm } = useUi();
  const [notify, setNotify] = useState(room.notify);
  const staff = room.role !== 'member';
  const owner = room.role === 'owner';

  const changeNotify = async (next: Notify) => {
    const old = notify;
    setNotify(next);
    const saved = await attempt(() =>
      call(`/rooms/${room.name}/me`, {
        method: 'PATCH',
        body: { notify: next },
      }),
    );
    if (saved) loadRooms();
    else setNotify(old);
  };

  const leave = async () => {
    const yes = await confirm({
      title: `Leave #${room.name}?`,
      text:
        room.visibility === 'private'
          ? 'You need a new invitation to come back.'
          : 'You can join again whenever you like.',
      action: 'Leave',
      danger: true,
    });
    if (yes) {
      await attempt(() =>
        call(`/rooms/${room.name}/leave`, { method: 'POST' }),
      );
    }
  };
  const remove = async () => {
    const yes = await confirm({
      title: `Delete #${room.name}?`,
      text: 'All its messages and pictures are deleted for everyone. This cannot be undone.',
      action: 'Delete room',
      danger: true,
    });
    if (yes) {
      await attempt(() => call(`/rooms/${room.name}`, { method: 'DELETE' }));
    }
  };

  return (
    <div className="space-y-7">
      <section aria-label="About">
        <RoomTile room={room} size={56} />
        <h3 className="mt-3 text-xl font-bold wrap-anywhere">#{room.name}</h3>
        {room.description && (
          <p dir="auto" className="mt-1 wrap-anywhere">
            {room.description}
          </p>
        )}
        <p className="text-soft mt-2 text-sm">
          {room.visibility === 'private' ? 'Private' : 'Public'} room with{' '}
          {room.memberCount} of up to {room.capacity} people, made on{' '}
          {longDate(room.createdAt)}
        </p>
      </section>

      {staff && <Reports room={room.name} onJump={onJump} />}

      <section>
        <label className="label" htmlFor="notify">
          Tell me about
        </label>
        <select
          id="notify"
          className="field"
          value={notify}
          onChange={(event) => void changeNotify(event.target.value as Notify)}
        >
          {NOTIFY.map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
        <div className="mt-3">
          <ListChoices room={room} />
        </div>
      </section>

      {staff && <TimerChoice room={room} />}
      {staff && <EditRoom room={room} owner={owner} />}
      {staff && <Bans room={room.name} />}

      <section className="border-line border-t pt-4">
        {owner ? (
          <>
            <button
              className="button button-danger w-full"
              onClick={() => void remove()}
            >
              Delete this room
            </button>
            <p className="text-soft mt-2 text-sm">
              To leave instead, make someone else the owner first: choose them
              under People.
            </p>
          </>
        ) : (
          <button
            className="button-quiet text-danger w-full"
            onClick={() => void leave()}
          >
            Leave this room
          </button>
        )}
      </section>
    </div>
  );
}

function EditRoom({ room, owner }: { room: RoomDetails; owner: boolean }) {
  const { call } = useChat();
  const { attempt } = useUi();
  const { values, changed, change, done, reset } = useDraft(
    `room ${room.name}`,
    {
      description: room.description,
      icon: room.icon,
      visibility: room.visibility,
      capacity: String(room.capacity),
    },
  );
  const { description, icon, visibility, capacity } = values;
  const [busy, setBusy] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const saved = await attempt(
      () =>
        call(`/rooms/${room.name}`, {
          method: 'PATCH',
          body: {
            description,
            icon,
            // Only the owner may send these.
            ...(owner && { visibility, capacity: Number(capacity) }),
          },
        }),
      'Room saved',
    );
    setBusy(false);
    if (saved) done(values);
  };

  return (
    <form onSubmit={save} noValidate className="space-y-5">
      <h3 className="text-lg font-bold">Room settings</h3>
      <div>
        <label className="label" htmlFor="room-about">
          What is it about?
        </label>
        <textarea
          id="room-about"
          className="field"
          rows={2}
          maxLength={200}
          value={description}
          onChange={(event) => change({ description: event.target.value })}
        />
      </div>
      <IconPicker
        name={room.name}
        value={icon}
        onChange={(next) => change({ icon: next })}
      />
      {owner && (
        <>
          <VisibilityPicker
            value={visibility}
            onChange={(next) => change({ visibility: next })}
          />
          <CapacityField
            value={capacity}
            onChange={(next) => change({ capacity: next })}
          />
        </>
      )}
      <SaveBar text="Save" changed={changed} busy={busy} onUndo={reset} />
    </form>
  );
}

function Bans({ room }: { room: string }) {
  const { call } = useChat();
  const { attempt } = useUi();
  const { data, reload } = useLoad<User[]>(`/rooms/${room}/bans`, {
    events: ['member:left'],
  });
  if (!data?.length) return null;
  return (
    <section>
      <h3 className="mb-2 text-lg font-bold">Banned people</h3>
      <ul>
        {data.map((user) => (
          <li
            key={user.username}
            className="flex items-center justify-between gap-2 py-1"
          >
            <span className="truncate">{user.name}</span>
            <button
              className="button-quiet px-3 text-sm"
              aria-label={`Allow ${user.name} again`}
              onClick={async () => {
                const done = await attempt(
                  () =>
                    call(
                      `/rooms/${room}/bans/${encodeURIComponent(user.username)}`,
                      { method: 'DELETE' },
                    ),
                  `${user.name} may come back`,
                );
                if (done) reload();
              }}
            >
              Allow again
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
