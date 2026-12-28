import { useId, useState, type FormEvent } from 'react';
import { useChat } from '../lib/chat';
import { findName, listNamesOf, MAX_NAME } from '../lib/chatLists';
import { titleOf } from '../lib/messages';
import type { RoomSummary } from '../lib/types';
import { useSafeClose, useUi } from '../lib/ui';
import ChatPicture from './ChatPicture';
import Dialog from './Dialog';

/** Makes a list of your chats, or changes one: its name and what is on it. */
export default function ListDialog({
  list = '',
  onClose,
  onSaved,
}: {
  /** Empty for a new one. */
  list?: string;
  onClose: () => void;
  /** With its name now. Empty when it is gone. */
  onSaved: (name: string) => void;
}) {
  const id = useId();
  const { rooms, offList, call, choose, loadRooms } = useChat();
  const { attempt } = useUi();
  const all = rooms ?? [];
  const isOn = (room: RoomSummary) => room.lists.includes(list);
  const [before] = useState(() => new Set(all.filter(isOn).map((r) => r.name)));
  const [name, setName] = useState(list);
  const [chosen, setChosen] = useState(before);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const changed =
    name !== list ||
    chosen.size !== before.size ||
    [...chosen].some((room) => !before.has(room));
  const close = useSafeClose(changed, onClose);

  const save = async (wanted: Set<string>, to: string) => {
    setBusy(true);
    // Chats that are hidden until the next message stay on it as well.
    const hidden = wanted.size ? offList.filter(isOn).map((r) => r.name) : [];
    const saved = await attempt(() =>
      call('/users/me/lists', {
        method: 'PUT',
        body: { name: to, before: list, rooms: [...wanted, ...hidden] },
      }),
    );
    if (saved) {
      for (const room of all) {
        const others = room.lists.filter((other) => other !== list);
        const lists = wanted.has(room.name) ? [...others, to] : others;
        if (lists.length || room.lists.length) choose(room.name, { lists });
      }
    }
    loadRooms();
    setBusy(false);
    if (!saved) return;
    onSaved(wanted.size ? to : '');
    onClose();
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const text = name.trim();
    if (!text) return setError('Give the list a name.');
    if (!chosen.size) return setError('Choose at least one chat.');
    const same = findName(
      listNamesOf(all).filter((other) => other !== list),
      text,
    );
    if (same) return setError(`You have a list called ${same} already.`);
    void save(chosen, text);
  };

  return (
    <Dialog
      title={list ? 'Change this list' : 'New list'}
      onClose={() => void close()}
    >
      <form onSubmit={submit}>
        <label className="label" htmlFor={id}>
          Name
        </label>
        <input
          id={id}
          className="field"
          dir="auto"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Family"
          maxLength={MAX_NAME}
          autoComplete="off"
          autoFocus
        />
        <fieldset className="mt-5">
          <legend className="label">Chats on it</legend>
          <div className="-mx-2 max-h-[40dvh] overflow-y-auto">
            {all.map((room) => (
              <label
                key={room.name}
                className="hover:bg-field flex min-h-13 cursor-pointer items-center gap-3 rounded-xl px-2"
              >
                <ChatPicture room={room} size={36} />
                <span dir="auto" className="min-w-0 flex-1 truncate">
                  {titleOf(room)}
                </span>
                <input
                  type="checkbox"
                  className="accent-brand size-5 shrink-0"
                  checked={chosen.has(room.name)}
                  onChange={({ target }) => {
                    const next = new Set(chosen);
                    if (target.checked) next.add(room.name);
                    else next.delete(room.name);
                    setChosen(next);
                  }}
                />
              </label>
            ))}
          </div>
        </fieldset>
        {error && (
          <p role="alert" className="text-danger mt-4">
            {error}
          </p>
        )}
        <div className="mt-5 flex gap-2">
          {list && (
            <button
              type="button"
              className="button-quiet text-danger"
              disabled={busy}
              onClick={() => void save(new Set(), list)}
            >
              Delete list
            </button>
          )}
          <button className="button flex-1" disabled={busy}>
            {list ? 'Save' : 'Make the list'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
