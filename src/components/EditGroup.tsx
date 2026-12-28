import { Megaphone } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { formWith, imageUrl } from '../lib/api';
import { useChat } from '../lib/chat';
import { isBlank, MAX_TITLE, titleOf } from '../lib/messages';
import type { Picture, RoomDetails, User } from '../lib/types';
import { useUi } from '../lib/ui';
import { useDraft } from '../lib/useDraft';
import { useLoad } from '../lib/useLoad';
import CapacityField from './CapacityField';
import { Rows, Switch } from './ChatRows';
import FormError from './FormError';
import GroupPicture from './GroupPicture';
import SaveBar from './SaveBar';
import TextField from './TextField';
import VisibilityPicker from './VisibilityPicker';

/** For the owner and admins. */
export default function EditGroup({ room }: { room: RoomDetails }) {
  const { call } = useChat();
  const { attempt } = useUi();
  const owner = room.role === 'owner';
  const { values, changed, change, done, reset } = useDraft(
    `room ${room.name}`,
    {
      title: titleOf(room),
      description: room.description,
      icon: room.icon,
      adminsOnly: room.adminsOnly,
      visibility: room.visibility,
      capacity: String(room.capacity),
    },
  );
  const { title, description, icon, adminsOnly, visibility, capacity } = values;
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (isBlank(title)) return setError('Give the group a name.');
    setError('');
    setBusy(true);
    const saved = await attempt(
      () =>
        call(`/rooms/${room.name}`, {
          method: 'PATCH',
          body: {
            title: title.trim(),
            description,
            icon,
            adminsOnly,
            // Only the owner may send these.
            ...(owner && { visibility, capacity: Number(capacity) }),
          },
        }),
      'Group saved',
    );
    setBusy(false);
    if (saved) done(values);
  };
  /** At once, without the button. */
  const setPicture = async (picture: Picture | null) => {
    setBusy(true);
    const path = `/rooms/${room.name}/picture`;
    await attempt(
      async () => {
        if (!picture) return call(path, { method: 'DELETE' });
        URL.revokeObjectURL(picture.preview);
        await call(path, {
          method: 'PUT',
          body: formWith('image', picture.blob, 'picture'),
        });
      },
      picture ? 'Picture changed' : 'Picture removed',
    );
    setBusy(false);
  };

  return (
    <div className="space-y-7">
      <form onSubmit={save} noValidate className="space-y-5">
        <TextField
          label="Name"
          maxLength={MAX_TITLE}
          value={title}
          onChange={(title) => change({ title })}
        />
        <GroupPicture
          name={room.name}
          icon={icon}
          picture={room.picture && imageUrl(room.picture)}
          busy={busy}
          onIcon={(next) => change({ icon: next })}
          onPicture={(picture) => void setPicture(picture)}
          onProblem={setError}
        />
        <div>
          <label className="label" htmlFor="group-about">
            What is it about?
          </label>
          <textarea
            id="group-about"
            className="field"
            dir="auto"
            rows={2}
            maxLength={200}
            value={description}
            onChange={(event) => change({ description: event.target.value })}
          />
        </div>
        <Rows>
          <Switch
            Icon={Megaphone}
            text="Only admins can write"
            on={adminsOnly}
            onChange={(next) => change({ adminsOnly: next })}
          />
        </Rows>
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
        <FormError text={error} />
        <SaveBar text="Save" changed={changed} busy={busy} onUndo={reset} />
      </form>
      <Bans room={room.name} />
    </div>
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
              className="button-quiet button-small"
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
