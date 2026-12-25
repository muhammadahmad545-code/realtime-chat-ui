import { useLocation, useNavigate } from 'react-router-dom';
import { useChat } from './chat';
import { titleOf } from './messages';
import type { RoomInfo } from './types';
import { useUi } from './ui';

/** What you can do with a chat in your list. Nobody else sees any of it. */
export function useListActions() {
  const { call, loadRooms, choose } = useChat();
  const { attempt } = useUi();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const act = async (action: () => Promise<void>, done?: string) => {
    if (await attempt(action, done)) loadRooms();
  };

  return {
    favourite: (room: RoomInfo, favourite: boolean) =>
      act(
        async () => {
          await call(`/rooms/${room.name}/me`, {
            method: 'PATCH',
            body: { favourite },
          });
          choose(room.name, { favourite });
        },
        favourite
          ? `${titleOf(room)} is one of your favourites`
          : `${titleOf(room)} is no longer one of your favourites`,
      ),
    /** Keeps it above the others, or lets it move again. */
    keepOnTop: (room: RoomInfo, top: boolean) =>
      act(
        async () => {
          await call(`/rooms/${room.name}/me`, {
            method: 'PATCH',
            body: { top },
          });
          choose(room.name, { top });
        },
        top
          ? `${titleOf(room)} stays at the top of your chats`
          : `${titleOf(room)} is no longer kept at the top`,
      ),
    markRead: (...rooms: RoomInfo[]) =>
      act(async () => {
        await Promise.all(
          rooms.map(({ name }) =>
            call(`/rooms/${name}/read`, { method: 'POST' }),
          ),
        );
      }),
    markUnread: (room: RoomInfo) => {
      // An open chat would count as read again straight away.
      if (pathname === `/chat/${room.name}`) navigate('/');
      return act(
        () => call(`/rooms/${room.name}/unread`, { method: 'POST' }),
        `${titleOf(room)} is marked as unread`,
      );
    },
  };
}
