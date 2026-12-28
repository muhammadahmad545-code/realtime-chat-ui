import { useChat } from './chat';
import { titleOf } from './messages';
import type { RoomDetails, RoomSummary } from './types';
import { useUi } from './ui';

/** Asks first, then leaves a group, or deletes it when it is yours. */
export function useLeaveGroup() {
  const { call } = useChat();
  const { attempt, confirm } = useUi();
  return async (room: RoomDetails | RoomSummary) => {
    const title = titleOf(room);
    if (room.role === 'owner') {
      const yes = await confirm({
        title: `Delete ${title}?`,
        text: 'All its messages, pictures and documents are deleted for everyone. This cannot be undone.',
        action: 'Delete group',
        danger: true,
      });
      if (yes) {
        await attempt(() => call(`/rooms/${room.name}`, { method: 'DELETE' }));
      }
      return;
    }
    const yes = await confirm({
      title: `Leave ${title}?`,
      text:
        room.visibility === 'private'
          ? 'You need a new invitation to come back.'
          : 'You can join again whenever you like.',
      action: 'Leave',
      danger: true,
    });
    if (yes) {
      await attempt(() =>
        call(`/rooms/${room.name}/leave`, { method: 'POST' }),
      );
    }
  };
}
