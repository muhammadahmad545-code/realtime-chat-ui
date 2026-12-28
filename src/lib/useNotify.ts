import { useChat } from './chat';
import type { ChatContext } from './chat';
import type { Membership, Notify, RoomDetails, RoomSummary } from './types';
import { useUi } from './ui';

export const useMine = (room: RoomDetails | RoomSummary) =>
  mineOf(room, useChat());

/** Your own choices for a chat, also when it is not on your list yet. */
export function mineOf(
  room: RoomDetails | RoomSummary,
  { rooms, chosen }: Pick<ChatContext, 'rooms' | 'chosen'>,
): Membership & { listed: boolean } {
  // The list hears about changes from your other devices as well.
  const listed = rooms?.find((r) => r.name === room.name);
  return listed
    ? { ...listed, listed: true }
    : { ...room, ...chosen[room.name], listed: false };
}

/** The same, with a way to change them that shows at once. */
export function useChoices(room: RoomDetails | RoomSummary) {
  const { call, loadRooms, choose } = useChat();
  const { attempt } = useUi();
  const mine = useMine(room);
  const save = async (
    next: Partial<Membership>,
    /** What the server is told, if it is not the same. */
    body: object = next,
  ): Promise<boolean> => {
    const names = Object.keys(next) as (keyof Membership)[];
    const before = Object.fromEntries(names.map((name) => [name, mine[name]]));
    choose(room.name, next);
    const saved = await attempt(() =>
      call(`/rooms/${room.name}/me`, { method: 'PATCH', body }),
    );
    if (saved) loadRooms();
    else choose(room.name, before);
    return saved;
  };
  return { mine, save };
}

/** Which messages of a chat you are told about, and ways to change it. */
export function useNotify(room: RoomDetails | RoomSummary) {
  const { mine, save } = useChoices(room);
  const { notify, quietUntil } = mine;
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
