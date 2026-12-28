import { useId, useState, type FormEvent } from 'react';
import { useSafeClose } from '../lib/ui';
import Dialog from './Dialog';
import GrowingList from './GrowingList';

const MAX_ITEMS = 50;
const HINTS = ['Milk', 'Bread'];

/** Writes a list of things that everyone in the chat can tick off. */
export default function ChecklistDialog({
  title,
  direct,
  onClose,
  onCreate,
}: {
  title: string;
  direct: boolean;
  onClose: () => void;
  onCreate: (name: string, items: string[]) => void;
}) {
  const id = useId();
  const [name, setName] = useState('');
  const [lines, setLines] = useState(['', '']);
  const [error, setError] = useState('');
  const close = useSafeClose(!!name || lines.some((text) => text), onClose);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const items = lines.map((text) => text.trim()).filter(Boolean);
    if (!name.trim()) return setError('Give it a name.');
    if (!items.length) return setError('Write at least one thing on it.');
    onCreate(name.trim(), items);
    onClose();
  };

  return (
    <Dialog title="New checklist" onClose={() => void close()}>
      <form onSubmit={submit} className="space-y-5">
        <div>
          <label className="label" htmlFor={id}>
            Name
          </label>
          <input
            id={id}
            className="field"
            dir="auto"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Shopping for Saturday"
            maxLength={120}
            autoComplete="off"
            autoFocus
          />
        </div>
        <GrowingList
          legend="What is on it"
          each="Thing"
          hint={(i) => HINTS[i] ?? 'Something else'}
          lines={lines}
          most={MAX_ITEMS}
          maxLength={120}
          onChange={setLines}
        />
        <p className="text-soft text-sm">
          {direct
            ? `You and ${title} can both tick things off and add more.`
            : `Everyone in ${title} can tick things off and add more.`}
        </p>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <button className="button w-full">Send checklist</button>
      </form>
    </Dialog>
  );
}
