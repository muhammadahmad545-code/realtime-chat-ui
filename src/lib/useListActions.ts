import { useLocation, useNavigate } from 'react-router-dom';
import { useChat } from './chat';
import { isOwnNotes, titleOf } from './messages';
import type { Membership, RoomInfo } from './types';
import { useUi } from './ui';

/** What you can do with a chat in your list. Nobody else sees any of it. */
export function useListActions() {
  const { me, rooms, call, loadRooms, choose } = useChat();
  const { attempt, confirm } = useUi();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const act = async (
    action: () => Promise<void>,
    done?: string,
    undo?: () => unknown,
  ) => {
    if (await attempt(action, done, undo)) loadRooms();
  };
  /** Changes what you chose for a chat; `before` puts it back. */
  const set = (
    room: RoomInfo,
    next: Partial<Membership>,
    done: string,
    before?: Partial<Membership>,
  ): Promise<void> =>
    act(
      async () => {
        await call(`/rooms/${room.name}/me`, { method: 'PATCH', body: next });
        choose(room.name, next.archived ? { ...next, top: false } : next);
      },
      done,
      before && (() => set(room, before, 'Taken back')),
    );

  return {
    favourite: (room: RoomInfo, favourite: boolean) =>
      set(
        room,
        { favourite },
        favourite
          ? `${titleOf(room)} is one of your favourites`
          : `${titleOf(room)} is no longer one of your favourites`,
        { favourite: !favourite },
      ),
    /** Keeps it above the others, or lets it move again. */
    keepOnTop: (room: RoomInfo, top: boolean) =>
      set(
        room,
        { top },
        top
          ? `${titleOf(room)} stays at the top of your chats`
          : `${titleOf(room)} is no longer kept at the top`,
        { top: !top },
      ),
    /** Apart from the other chats, and quiet. */
    archive: (room: RoomInfo, archived: boolean) =>
      set(
        room,
        { archived },
        archived
          ? `${titleOf(room)} is archived. You find it above your chats.`
          : `${titleOf(room)} is back in your chats`,
        // The archive has no chats that are kept at the top.
        archived && rooms?.find(({ name }) => name === room.name)?.top
          ? { archived: false, top: true }
          : { archived: !archived },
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
        choose(room.name, {
          favourite: false,
          top: false,
          archived: false,
          lists: [],
        });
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
