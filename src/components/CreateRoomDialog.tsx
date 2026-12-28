import { X } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useChat } from '../lib/chat';
import { isBlank } from '../lib/messages';
import type { RoomInfo, User } from '../lib/types';
import { useSafeClose, useUi } from '../lib/ui';
import { usePicture } from '../lib/usePicture';
import Avatar from './Avatar';
import Dialog from './Dialog';
import GroupPicture from './GroupPicture';
import PeopleSearch from './PeopleSearch';
import VisibilityPicker from './VisibilityPicker';

export const MAX_MEMBERS = 500;
export const MAX_TITLE = 50;

/** Makes a group: private for people you choose, or public for everyone. */
export default function CreateRoomDialog({
  title: startTitle = '',
  visibility: startVisibility = 'private',
  onClose,
}: {
  title?: string;
  visibility?: RoomInfo['visibility'];
  onClose: () => void;
}) {
  const { me, call } = useChat();
  const { toast } = useUi();
  const navigate = useNavigate();
  const id = useId();
  const [title, setTitle] = useState(startTitle);
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('');
  const [picture, setPicture] = usePicture();
  const [visibility, setVisibility] = useState(startVisibility);
  const [people, setPeople] = useState<User[]>([]);
  const [error, setError] = useState('');
  const [nameless, setNameless] = useState(false);
  const [busy, setBusy] = useState(false);
  const close = useSafeClose(
    title !== startTitle ||
      !!description ||
      !!icon ||
      !!picture ||
      !!people.length,
    onClose,
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    // The dialog can be opened from inside another form.
    event.stopPropagation();
    if (isBlank(title)) {
      setNameless(true);
      return document.getElementById(`${id}-title`)?.focus();
    }
    setBusy(true);
    setError('');
    let group: RoomInfo;
    try {
      group = await call<RoomInfo>('/rooms', {
        method: 'POST',
        body: {
          title: title.trim(),
          description: description.trim(),
          icon,
          visibility,
        },
      });
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
      return;
    }
    // The group is there now. What does not work can be done again in its info.
    const failed: string[] = [];
    if (picture) {
      const form = new FormData();
      form.append('image', picture.blob, 'picture');
      await call(`/rooms/${group.name}/picture`, {
        method: 'PUT',
        body: form,
      }).catch(() => failed.push('its picture'));
    }
    for (const { username, name } of people) {
      await call(`/rooms/${group.name}/invitations`, {
        method: 'POST',
        body: { username },
      }).catch(() => failed.push(name));
    }
    onClose();
    navigate(`/chat/${group.name}`, { state: { came: true } });
    if (failed.length) {
      toast(
        `The group is ready, but this did not work: ${failed.join(', ')}. Try it again in the group info.`,
        true,
      );
    } else if (people.length) {
      toast('The group is ready and the invitations are sent');
    }
  };

  return (
    <Dialog title="New group" onClose={() => void close()}>
      <form id={id} onSubmit={submit} noValidate className="space-y-5">
        <div>
          <label className="label" htmlFor={`${id}-title`}>
            Name
          </label>
          <input
            id={`${id}-title`}
            className="field"
            dir="auto"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              setNameless(false);
            }}
            aria-invalid={nameless}
            aria-describedby={nameless ? `${id}-nameless` : undefined}
            placeholder="Weekend cricket"
            maxLength={MAX_TITLE}
            autoComplete="off"
            autoFocus
          />
          {nameless && (
            <p
              id={`${id}-nameless`}
              role="alert"
              className="text-danger mt-1 text-sm"
            >
              Give the group a name.
            </p>
          )}
        </div>
        <GroupPicture
          name={title || 'group'}
          icon={icon}
          picture={picture?.preview ?? null}
          onIcon={setIcon}
          onPicture={setPicture}
          onProblem={setError}
        />
        <VisibilityPicker value={visibility} onChange={setVisibility} />
        <div>
          <label className="label" htmlFor={`${id}-about`}>
            What is it about?{' '}
            <span className="text-soft font-normal">Optional</span>
          </label>
          <input
            id={`${id}-about`}
            className="field"
            dir="auto"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={200}
            autoComplete="off"
          />
        </div>
      </form>
      {/* Not inside the form: Enter in the search must not make the group. */}
      <div className="mt-5">
        {people.length > 0 && (
          <ul
            aria-label="People you will invite"
            className="mb-3 flex flex-wrap gap-2"
          >
            {people.map((user) => (
              <li key={user.username}>
                <button
                  className="bg-tint flex min-h-9 items-center gap-2 rounded-full py-1 pr-2 pl-1 text-sm font-semibold"
                  aria-label={`Do not invite ${user.name}`}
                  onClick={() =>
                    setPeople((old) => old.filter((one) => one !== user))
                  }
                >
                  <Avatar user={user} size={28} />
                  {user.name}
                  <X size={15} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <PeopleSearch label="Invite people">
          {(user) =>
            user.username === me.username ? (
              <span className="text-soft text-sm">You</span>
            ) : people.some(({ username }) => username === user.username) ? (
              <span className="text-soft text-sm">Added</span>
            ) : (
              <button
                className="button-quiet whole-row px-3 text-sm"
                aria-label={`Add ${user.name}`}
                onClick={() => setPeople((old) => [...old, user])}
              >
                Add
              </button>
            )
          }
        </PeopleSearch>
      </div>
      {error && (
        <p role="alert" className="text-danger mt-4">
          {error}
        </p>
      )}
      <button form={id} className="button mt-5 w-full" disabled={busy}>
        {busy ? 'One moment…' : 'Create group'}
      </button>
    </Dialog>
  );
}

export function CapacityField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div>
      <label className="label" htmlFor={id}>
        Most people allowed
      </label>
      <input
        id={id}
        className="field w-28"
        type="number"
        inputMode="numeric"
        min={2}
        max={MAX_MEMBERS}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
