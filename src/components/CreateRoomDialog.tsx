import { useId, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useChat } from '../lib/chat';
import { toRoomName } from '../lib/messages';
import type { RoomInfo } from '../lib/types';
import { useSafeClose } from '../lib/ui';
import Dialog from './Dialog';
import IconPicker from './IconPicker';
import VisibilityPicker from './VisibilityPicker';

export const MAX_MEMBERS = 500;

export default function CreateRoomDialog({
  name: startName = '',
  onClose,
  onCreated,
}: {
  name?: string;
  onClose: () => void;
  onCreated?: () => void;
}) {
  const { call } = useChat();
  const navigate = useNavigate();
  const id = useId();
  const [text, setText] = useState(startName);
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('');
  const [visibility, setVisibility] =
    useState<RoomInfo['visibility']>('public');
  const [capacity, setCapacity] = useState('100');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const name = toRoomName(text);
  const close = useSafeClose(
    text !== startName || !!description || !!icon,
    onClose,
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    // The dialog can be opened from inside another form.
    event.stopPropagation();
    if (!name) {
      setError('Give the room a name with letters from a to z or numbers.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await call('/rooms', {
        method: 'POST',
        body: {
          name,
          description: description.trim(),
          icon,
          visibility,
          capacity: Number(capacity),
        },
      });
      onClose();
      navigate(`/chat/${name}`, { state: { came: !onCreated } });
      onCreated?.();
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  };

  return (
    <Dialog title="Create a room" onClose={() => void close()}>
      <form onSubmit={submit} noValidate className="space-y-5">
        <div>
          <label className="label" htmlFor={`${id}-name`}>
            Name
          </label>
          <input
            id={`${id}-name`}
            className="field"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Weekend cricket"
            maxLength={40}
            autoComplete="off"
            aria-describedby={`${id}-help`}
          />
          <p id={`${id}-help`} className="text-soft mt-1.5 text-sm">
            {name ? (
              <>
                It will be called <strong className="text-ink">#{name}</strong>.
                This cannot be changed later.
              </>
            ) : (
              'Small letters, numbers and dashes.'
            )}
          </p>
        </div>
        <div>
          <label className="label" htmlFor={`${id}-about`}>
            What is it about?{' '}
            <span className="text-soft font-normal">Optional</span>
          </label>
          <input
            id={`${id}-about`}
            className="field"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={200}
            autoComplete="off"
          />
        </div>
        <IconPicker name={name} value={icon} onChange={setIcon} />
        <VisibilityPicker value={visibility} onChange={setVisibility} />
        <CapacityField value={capacity} onChange={setCapacity} />
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <button className="button w-full" disabled={busy}>
          {busy ? 'One moment…' : 'Create room'}
        </button>
      </form>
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
