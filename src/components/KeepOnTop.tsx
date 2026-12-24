import { useChat } from '../lib/chat';
import type { RoomDetails } from '../lib/types';
import { useKeepOnTop } from '../lib/useKeepOnTop';

/** The switch in the details of a chat. */
export default function KeepOnTop({ room }: { room: RoomDetails }) {
  const { rooms } = useChat();
  const keepOnTop = useKeepOnTop();
  // The list hears about changes from your other devices as well.
  const top = rooms?.find((r) => r.name === room.name)?.top ?? room.top;
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3">
      <input
        type="checkbox"
        className="accent-brand size-5 shrink-0"
        checked={top}
        onChange={(event) => void keepOnTop(room, event.target.checked)}
      />
      <span className="font-semibold">Keep at the top of my chats</span>
    </label>
  );
}
