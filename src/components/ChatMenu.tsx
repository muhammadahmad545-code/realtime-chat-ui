import {
  Archive,
  ArchiveRestore,
  Ban,
  Bell,
  BellOff,
  Heart,
  HeartOff,
  ImageIcon,
  Info,
  LogOut,
  Pin,
  Search,
  Star,
  Trash2,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import { useBlock } from '../lib/direct';
import { useChat } from '../lib/chat';
import { GONE, isOwnNotes } from '../lib/messages';
import { placeNextTo } from '../lib/placeNextTo';
import type { RoomDetails } from '../lib/types';
import { useListActions } from '../lib/useListActions';
import { useMine, useNotify } from '../lib/useNotify';
import Dialog from './Dialog';
import type { PanelName } from './RoomPanel';
import { useLeaveGroup } from './RoomSettings';

/** The three dots above an open chat. */
export default function ChatMenu({
  room,
  at,
  onClose,
  onPanel,
  onMute,
}: {
  room: RoomDetails;
  at: DOMRect;
  onClose: () => void;
  onPanel: (panel: PanelName) => void;
  onMute: () => void;
}) {
  const { favourite, archive, deleteChat } = useListActions();
  const { me } = useChat();
  const { notify, unmute } = useNotify(room);
  const leave = useLeaveGroup();
  const block = useBlock();
  const { person } = room;
  const { favourite: loved, archived } = useMine(room);
  const item = (
    Icon: LucideIcon,
    text: string,
    act: () => unknown,
    red = false,
  ) => (
    <button
      className={`button-plain w-full md:min-h-10 ${red ? 'text-danger' : ''}`}
      onClick={() => {
        onClose();
        act();
      }}
    >
      <Icon size={18} aria-hidden="true" /> {text}
    </button>
  );
  return (
    <Dialog
      look="menu"
      title="Chat menu"
      style={placeNextTo(at, 250)}
      onClose={onClose}
    >
      {item(Info, person ? 'Contact info' : 'Group info', () =>
        onPanel('about'),
      )}
      {item(Search, 'Search', () => onPanel('search'))}
      {item(ImageIcon, 'Media, links and docs', () => onPanel('shared'))}
      {item(Star, 'Starred messages', () => onPanel('starred'))}
      {item(Pin, 'Pinned messages', () => onPanel('pins'))}
      {notify === 'off'
        ? item(Bell, 'Unmute', unmute)
        : item(BellOff, 'Mute notifications', onMute)}
      {loved
        ? item(HeartOff, 'Remove from favourites', () => favourite(room, false))
        : item(Heart, 'Add to favourites', () => favourite(room, true))}
      {archived
        ? item(ArchiveRestore, 'Take out of the archive', () =>
            archive(room, false),
          )
        : item(Archive, 'Archive', () => archive(room, true))}
      {item(Trash2, 'Delete chat for me', () => deleteChat(room), true)}
      {person
        ? person.username !== GONE &&
          !isOwnNotes(room, me.username) &&
          item(
            Ban,
            `${room.blocked ? 'Unblock' : 'Block'} ${person.name}`,
            () => block(person, !room.blocked),
            !room.blocked,
          )
        : room.role === 'owner'
          ? item(UsersRound, 'Delete for everyone', () => leave(room), true)
          : item(LogOut, 'Leave group', () => leave(room), true)}
    </Dialog>
  );
}
