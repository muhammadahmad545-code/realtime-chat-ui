import { useChat } from './chat';
import type { Membership, Notify, RoomDetails, RoomSummary } from './types';
import { useUi } from './ui';

/** Your own choices for a chat, also when it is not on your list yet. */
export function useMine(room: RoomDetails | RoomSummary): Membership & {
  listed: boolean;
} {
  const { rooms, chosen } = useChat();
  // The list hears about changes from your other devices as well.
  const listed = rooms?.find((r) => r.name === room.name);
  return listed
    ? { ...listed, listed: true }
    : { ...room, ...chosen[room.name], listed: false };
}

/** Which messages of a chat you are told about, and ways to change it. */
export function useNotify(room: RoomDetails | RoomSummary) {
  const { call, loadRooms, choose } = useChat();
  const { attempt } = useUi();
  const { notify, quietUntil } = useMine(room);

  const save = async (
    next: Pick<Membership, 'notify' | 'quietUntil'>,
    body: object,
  ) => {
    choose(room.name, next);
    const saved = await attempt(() =>
      call(`/rooms/${room.name}/me`, { method: 'PATCH', body }),
    );
    if (saved) loadRooms();
    else choose(room.name, { notify, quietUntil });
  };
  /** With minutes, a mute ends by itself and the choice before counts again. */
  const change = (next: Notify, minutes?: number) =>
    save(
      {
        notify: next,
        quietUntil: minutes
          ? new Date(Date.now() + minutes * 60_000).toISOString()
          : null,
      },
      { notify: next, quietMinutes: minutes },
    );
  /** The server knows what was chosen before, and the list then shows it. */
  const unmute = () =>
    save({ notify: 'all', quietUntil: null }, { unmute: true });
  return { notify, quietUntil, change, unmute };
}
