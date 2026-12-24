import { useChat } from './chat';
import { titleOf } from './messages';
import type { RoomInfo } from './types';
import { useUi } from './ui';

/** Keeps a chat above the others in your list, or lets it move again. */
export function useKeepOnTop() {
  const { call, loadRooms } = useChat();
  const { attempt } = useUi();
  return async (room: RoomInfo, top: boolean) => {
    const saved = await attempt(
      () => call(`/rooms/${room.name}/me`, { method: 'PATCH', body: { top } }),
      top
        ? `${titleOf(room)} stays at the top of your chats`
        : `${titleOf(room)} is no longer kept at the top`,
    );
    if (saved) loadRooms();
  };
}
