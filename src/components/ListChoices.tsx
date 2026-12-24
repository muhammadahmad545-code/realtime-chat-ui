import { useChat } from '../lib/chat';
import type { RoomDetails } from '../lib/types';
import { useListActions } from '../lib/useListActions';

/** In the details of a chat: how it shows in your own list. */
export default function ListChoices({ room }: { room: RoomDetails }) {
  const { rooms } = useChat();
  const { keepOnTop, markUnread } = useListActions();
  // The list hears about changes from your other devices as well.
  const top = rooms?.find((r) => r.name === room.name)?.top ?? room.top;
  return (
    <div className="space-y-2">
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          className="accent-brand size-5 shrink-0"
          checked={top}
          onChange={(event) => void keepOnTop(room, event.target.checked)}
        />
        <span className="font-semibold">Keep at the top of my chats</span>
      </label>
      <button
        className="button-quiet w-full"
        onClick={() => void markUnread(room)}
      >
        Mark as unread
      </button>
    </div>
  );
}
