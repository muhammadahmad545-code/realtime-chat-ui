import {
  Archive,
  ArchiveRestore,
  Ban,
  Bell,
  BellOff,
  Heart,
  HeartOff,
  ListPlus,
  LogOut,
  Palette,
  Pin,
  PinOff,
  Trash2,
  UsersRound,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useChat } from '../lib/chat';
import { useBlock } from '../lib/direct';
import { GONE, isOwnNotes, titleOf } from '../lib/messages';
import type { RoomDetails, RoomSummary } from '../lib/types';
import { useListActions } from '../lib/useListActions';
import { useMine, useNotify } from '../lib/useNotify';
import type { ChatDialog } from './ChatDialogs';
import Menu, { MenuItem, MenuLine } from './Menu';
import { useLeaveGroup } from './RoomSettings';

/** What you can do with a chat: from your list, and from the open chat itself. */
export default function ChatMenu({
  room,
  title = `Actions for ${titleOf(room)}`,
  at,
  shift,
  onClose,
  onOpen,
  children,
}: {
  room: RoomSummary | RoomDetails;
  title?: string;
  at: DOMRect;
  shift?: number;
  onClose: () => void;
  /** Some of it needs a dialog, see ChatDialogs. */
  onOpen: (dialog: ChatDialog) => void;
  /** What is only possible here comes first. */
  children?: ReactNode;
}) {
  const { me } = useChat();
  const { favourite, keepOnTop, archive, deleteChat } = useListActions();
  const { notify, unmute } = useNotify(room);
  const mine = useMine(room);
  const leave = useLeaveGroup();
  const block = useBlock();
  const { person } = room;
  // Only an open chat knows.
  const blocked = 'blocked' in room ? room.blocked : null;
  return (
    <Menu title={title} at={at} shift={shift} onClose={onClose}>
      {children}
      {children && <MenuLine />}
      <MenuItem
        Icon={mine.top ? PinOff : Pin}
        onClick={() => keepOnTop(room, !mine.top)}
      >
        {mine.top ? 'No longer keep at the top' : 'Keep at the top'}
      </MenuItem>
      <MenuItem
        Icon={mine.favourite ? HeartOff : Heart}
        onClick={() => favourite(room, !mine.favourite)}
      >
        {mine.favourite ? 'Remove from favourites' : 'Add to favourites'}
      </MenuItem>
      <MenuItem Icon={ListPlus} onClick={() => onOpen('lists')}>
        Put on a list
      </MenuItem>
      <MenuItem Icon={Palette} onClick={() => onOpen('look')}>
        Colour and background
      </MenuItem>
      {notify === 'off' ? (
        <MenuItem Icon={Bell} onClick={unmute}>
          Unmute
        </MenuItem>
      ) : (
        <MenuItem Icon={BellOff} onClick={() => onOpen('mute')}>
          Mute
        </MenuItem>
      )}
      <MenuItem
        Icon={mine.archived ? ArchiveRestore : Archive}
        onClick={() => archive(room, !mine.archived)}
      >
        {mine.archived ? 'Take out of the archive' : 'Archive'}
      </MenuItem>
      <MenuLine />
      {person &&
        blocked !== null &&
        person.username !== GONE &&
        !isOwnNotes(room, me.username) && (
          <MenuItem
            Icon={Ban}
            danger={!blocked}
            onClick={() => block(person, !blocked)}
          >
            {blocked ? 'Unblock' : 'Block'} {person.name}
          </MenuItem>
        )}
      <MenuItem Icon={Trash2} danger onClick={() => deleteChat(room)}>
        Delete chat for me
      </MenuItem>
      {!person && (
        <MenuItem
          Icon={room.role === 'owner' ? UsersRound : LogOut}
          danger
          onClick={() => leave(room)}
        >
          {room.role === 'owner' ? 'Delete for everyone' : 'Leave group'}
        </MenuItem>
      )}
    </Menu>
  );
}
