import { useLocation, useNavigate } from 'react-router-dom';
import { useChat } from './chat';
import { isOwnNotes, titleOf } from './messages';
import type { RoomInfo } from './types';
import { useUi } from './ui';

/** What you can do with a chat in your list. Nobody else sees any of it. */
export function useListActions() {
  const { me, call, loadRooms, choose } = useChat();
  const { attempt, confirm } = useUi();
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
    /** Apart from the other chats, and quiet. */
    archive: (room: RoomInfo, archived: boolean) =>
      act(
        async () => {
          await call(`/rooms/${room.name}/me`, {
            method: 'PATCH',
            body: { archived },
          });
          choose(room.name, archived ? { archived, top: false } : { archived });
        },
        archived
          ? `${titleOf(room)} is archived. You find it above your chats.`
          : `${titleOf(room)} is back in your chats`,
      ),
    /** Only for yourself. A group you stay in. */
    deleteChat: async (room: RoomInfo) => {
      const yes = await confirm({
        title: `Delete ${titleOf(room)}?`,
        text: isOwnNotes(room, me.username)
          ? 'All your notes in it are deleted. This cannot be undone.'
          : room.person
            ? 'The chat and all its messages are deleted for you. The other person keeps their copy.'
            : 'The chat and all its messages are deleted for you. Everyone else keeps them, and you stay in the group: the chat comes back with the next message.',
        action: 'Delete for me',
        danger: true,
      });
      if (!yes) return;
      await act(async () => {
        await call(`/rooms/${room.name}/clear`, { method: 'POST' });
        choose(room.name, { favourite: false, top: false, archived: false });
        if (pathname === `/chat/${room.name}`) navigate('/');
      }, 'The chat is deleted for you');
    },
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
