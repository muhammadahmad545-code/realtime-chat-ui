import { useState } from 'react';
import { useChat } from './chat';
import type { Notify, RoomDetails } from './types';
import { useUi } from './ui';

/** Which messages of a chat you are told about, and a way to change it. */
export function useNotify(room: RoomDetails) {
  const { call, rooms, patchRoom } = useChat();
  const { attempt } = useUi();
  // A conversation without messages is not on the list.
  const [mine, setMine] = useState(room.notify);
  const now = rooms?.find((r) => r.name === room.name)?.notify ?? mine;

  const show = (next: Notify) => {
    setMine(next);
    patchRoom(room.name, { notify: next });
  };
  const change = async (next: Notify) => {
    show(next);
    const saved = await attempt(() =>
      call(`/rooms/${room.name}/me`, {
        method: 'PATCH',
        body: { notify: next },
      }),
    );
    if (!saved) show(now);
  };
  return [now, change] as const;
}
