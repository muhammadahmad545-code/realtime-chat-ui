import type { RoomDetails, RoomSummary } from '../lib/types';
import ChatListsDialog from './ChatListsDialog';
import ChatLookDialog from './ChatLookDialog';
import MuteDialog from './MuteDialog';

const DIALOGS = {
  mute: MuteDialog,
  lists: ChatListsDialog,
  look: ChatLookDialog,
};
export type ChatDialog = keyof typeof DIALOGS;

/** Your own choices for a chat that need more than one press. */
export default function ChatDialogs({
  open,
  ...props
}: {
  open: ChatDialog | null;
  room: RoomDetails | RoomSummary;
  onClose: () => void;
}) {
  const Open = open && DIALOGS[open];
  return Open && <Open {...props} />;
}
