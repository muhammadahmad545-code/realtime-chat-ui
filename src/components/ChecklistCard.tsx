import { Check, Plus, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { ListItem, Message } from '../lib/types';
import { useLastChoice } from '../lib/useLastChoice';

const MAX_ITEMS = 50;

/** Changes the list of a message. True when it worked. */
export type ChangeList = (
  method: 'POST' | 'PUT' | 'DELETE',
  item?: string,
  body?: object,
) => Promise<boolean>;

/** Things to tick off together. The name of the list is the text above them. */
export default function ChecklistCard({
  message,
  items,
  me,
  mayClear,
  disabled,
  mayAdd,
  onChange,
}: {
  message: Message;
  items: ListItem[];
  me: string;
  /** May take anything off the list. */
  mayClear: boolean;
  disabled: boolean;
  mayAdd: boolean;
  onChange: ChangeList;
}) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const done = items.filter((item) => item.done).length;
  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    if (await onChange('POST', undefined, { text: text.trim() })) setText('');
    setBusy(false);
  };
  return (
    <div className="w-80 max-w-full px-3.5 pb-3">
      <div className="mb-2 flex items-center gap-2.5 text-sm">
        <span
          aria-hidden="true"
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-current/18"
        >
          <span
            className="block h-full rounded-full bg-current transition-[width] duration-300"
            style={{ width: `${items.length && (done / items.length) * 100}%` }}
          />
        </span>
        <span className="tabular-nums">
          {items.length > 0 && done === items.length
            ? 'All done'
            : `${done} of ${items.length} done`}
        </span>
      </div>
      <ul aria-label={message.content}>
        {items.map((item) => (
          <Item
            key={item.id}
            item={item}
            disabled={disabled}
            mayRemove={!disabled && (mayClear || item.by === me)}
            onChange={onChange}
          />
        ))}
      </ul>
      {mayAdd && items.length < MAX_ITEMS && (
        <form
          onSubmit={(event) => void add(event)}
          className="mt-1.5 flex items-center gap-1 rounded-xl bg-current/8 pl-3 focus-within:bg-current/14"
        >
          <input
            className="min-h-10 min-w-0 flex-1 bg-transparent text-[0.95rem] outline-none placeholder:text-current/75 pointer-coarse:min-h-11"
            dir="auto"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Add something"
            aria-label={`Add to ${message.content}`}
            maxLength={120}
            autoComplete="off"
            enterKeyHint="done"
          />
          <button
            className="grid size-10 shrink-0 place-items-center rounded-xl transition-colors enabled:hover:bg-current/12 disabled:opacity-50 pointer-coarse:size-11"
            aria-label="Add to the checklist"
            data-tip="Add"
            disabled={!text.trim() || busy}
          >
            <Plus size={19} />
          </button>
        </form>
      )}
    </div>
  );
}

function Item({
  item,
  disabled,
  mayRemove,
  onChange,
}: {
  item: ListItem;
  disabled: boolean;
  mayRemove: boolean;
  onChange: ChangeList;
}) {
  const [done, choose] = useLastChoice(!!item.done, (done) =>
    onChange('PUT', item.id, { done }),
  );
  return (
    <li className="group/thing flex items-center">
      <button
        role="checkbox"
        aria-checked={done}
        className="flex min-h-9 min-w-0 flex-1 items-start gap-2.5 rounded-lg py-1.5 text-left enabled:hover:bg-current/8 pointer-coarse:min-h-11"
        disabled={disabled}
        data-tip={item.done ? `Done by ${item.done.name}` : undefined}
        onClick={() => choose(!done)}
      >
        <span
          aria-hidden="true"
          className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border-2 border-current transition-colors ${done ? 'bg-current' : ''}`}
        >
          {done && <Check size={14} strokeWidth={4} className="list-check" />}
        </span>
        <span
          dir="auto"
          className={`min-w-0 flex-1 wrap-anywhere ${done ? 'line-through opacity-75' : ''}`}
        >
          {item.text}
        </span>
      </button>
      {mayRemove && (
        <button
          className="grid size-9 shrink-0 place-items-center rounded-lg opacity-0 transition-opacity group-hover/thing:opacity-80 hover:bg-current/12 focus-visible:opacity-100 pointer-coarse:size-11 pointer-coarse:opacity-70"
          aria-label={`Take ${item.text} off the checklist`}
          data-tip="Take it off"
          onClick={() => void onChange('DELETE', item.id)}
        >
          <X size={16} />
        </button>
      )}
    </li>
  );
}
