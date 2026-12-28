import { Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useChat } from '../lib/chat';
import { findName, listNamesOf, MAX_NAME, MOST_LISTS } from '../lib/chatLists';
import { titleOf } from '../lib/messages';
import type { RoomDetails, RoomSummary } from '../lib/types';
import { useChoices } from '../lib/useNotify';
import Dialog from './Dialog';

/** On which of your own lists a chat is. */
export default function ChatListsDialog({
  room,
  onClose,
}: {
  room: RoomDetails | RoomSummary;
  onClose: () => void;
}) {
  const { rooms } = useChat();
  const { mine, save } = useChoices(room);
  const [text, setText] = useState('');
  const all = [
    ...new Set([...listNamesOf(rooms ?? []), ...mine.lists]),
  ].toSorted((a, b) => a.localeCompare(b));
  const full = mine.lists.length >= MOST_LISTS;
  const put = (name: string, on: boolean) =>
    save({
      lists: on
        ? [...mine.lists, name]
        : mine.lists.filter((list) => list !== name),
    });
  const add = async (event: FormEvent) => {
    event.preventDefault();
    const name = text.trim();
    if (!name) return;
    const known = findName(all, name) ?? name;
    if (mine.lists.includes(known) || (await put(known, true))) setText('');
  };
  return (
    <Dialog title="Your lists" onClose={onClose}>
      <p className="text-soft mb-4">
        Put {titleOf(room)} on a list, such as Work or Family. Each list has its
        own button above your chats. Nobody else sees them.
      </p>
      {all.length > 0 && (
        <ul aria-label="Your lists" className="mb-4">
          {all.map((name) => {
            const on = mine.lists.includes(name);
            return (
              <li key={name}>
                <label className="hover:bg-field -mx-2 flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-2">
                  <input
                    type="checkbox"
                    className="accent-brand size-5 shrink-0"
                    checked={on}
                    disabled={!on && full}
                    onChange={() => void put(name, !on)}
                  />
                  <span dir="auto" className="font-medium wrap-anywhere">
                    {name}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
      {full ? (
        <p className="text-soft text-sm">
          A chat can be on up to {MOST_LISTS} lists.
        </p>
      ) : (
        <form onSubmit={(event) => void add(event)} className="flex gap-2">
          <input
            className="field"
            dir="auto"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="New list"
            aria-label="Name of a new list"
            maxLength={MAX_NAME}
            autoComplete="off"
          />
          <button className="button-quiet shrink-0" disabled={!text.trim()}>
            <Plus size={18} aria-hidden="true" /> Add
          </button>
        </form>
      )}
    </Dialog>
  );
}
