import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useChat } from '../lib/chat';
import { isUnseen, othersFirst } from '../lib/statuses';
import StatusAvatar from './StatusAvatar';
import StatusDialog from './StatusDialog';

const ITEM =
  'hover:bg-field relative flex w-17 shrink-0 flex-col items-center gap-1.5 rounded-2xl px-1 py-2 transition-colors';

/** Faces above your chats, while someone shows a status. */
export default function StatusStrip({
  onShow,
}: {
  onShow: (username: string) => void;
}) {
  const { me, statuses } = useChat();
  const [adding, setAdding] = useState(false);
  if (!statuses.length) return null;
  const mine = statuses.some((one) => one.mine);
  return (
    <div
      role="group"
      aria-label="Statuses"
      className="mb-1 flex overflow-x-auto [scrollbar-width:none]"
    >
      <button
        className={ITEM}
        onClick={() => (mine ? onShow(me.username) : setAdding(true))}
      >
        <span className="relative">
          <StatusAvatar user={me} size={52} />
          {!mine && (
            <span className="bg-brand text-on-brand border-side absolute -right-1 -bottom-1 grid size-6 place-items-center rounded-full border-2">
              <Plus size={14} strokeWidth={3} aria-hidden="true" />
            </span>
          )}
        </span>
        <span className="w-full truncate text-center text-xs font-medium">
          {mine ? 'You' : 'Add yours'}
        </span>
      </button>
      {othersFirst(statuses).map((one) => (
        <button
          key={one.user.username}
          className={ITEM}
          aria-label={`Status of ${one.user.name}${isUnseen(one) ? ', new' : ''}`}
          onClick={() => onShow(one.user.username)}
        >
          <StatusAvatar user={one.user} size={52} />
          <span
            className={`w-full truncate text-center text-xs ${isUnseen(one) ? 'font-bold' : 'text-soft font-medium'}`}
          >
            {one.user.name.split(' ')[0]}
          </span>
        </button>
      ))}
      {adding && <StatusDialog onClose={() => setAdding(false)} />}
    </div>
  );
}
