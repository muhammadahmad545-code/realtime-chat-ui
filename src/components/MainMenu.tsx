import {
  CalendarDays,
  ListPlus,
  LogOut,
  MailOpen,
  ReceiptText,
  Settings,
  SquarePen,
  Star,
  UsersRound,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useChat } from '../lib/chat';
import { isNew } from '../lib/messages';
import { useListActions } from '../lib/useListActions';
import { useSignOut } from '../lib/useSignOut';
import Menu, { MenuItem, MenuLine } from './Menu';

/** The three dots above your chats. */
export default function MainMenu({
  at,
  onClose,
  onNewChat,
  onNewGroup,
  onNewList,
}: {
  at: DOMRect;
  onClose: () => void;
  onNewChat: () => void;
  onNewGroup: () => void;
  onNewList: () => void;
}) {
  const { rooms } = useChat();
  const navigate = useNavigate();
  const { markRead } = useListActions();
  const signOut = useSignOut();
  const unread = (rooms ?? []).filter((room) => isNew(room) && !room.archived);
  const go = (to: string) => () =>
    navigate(to, { state: { back: 'your chats' } });
  return (
    <Menu title="Menu" at={at} onClose={onClose}>
      <MenuItem Icon={UsersRound} onClick={onNewGroup}>
        New group
      </MenuItem>
      <MenuItem Icon={SquarePen} onClick={onNewChat}>
        New chat
      </MenuItem>
      {!!rooms?.length && (
        <MenuItem Icon={ListPlus} onClick={onNewList}>
          New list of chats
        </MenuItem>
      )}
      <MenuLine />
      <MenuItem Icon={Star} onClick={go('/starred')}>
        Starred messages
      </MenuItem>
      <MenuItem Icon={CalendarDays} onClick={go('/events')}>
        Events
      </MenuItem>
      <MenuItem Icon={ReceiptText} onClick={go('/bills')}>
        Bills
      </MenuItem>
      {unread.length > 0 && (
        <MenuItem Icon={MailOpen} onClick={() => markRead(...unread)}>
          Mark all as read
        </MenuItem>
      )}
      <MenuItem Icon={Settings} onClick={go('/settings')}>
        Settings
      </MenuItem>
      <MenuLine />
      <MenuItem Icon={LogOut} onClick={() => void signOut()}>
        Sign out
      </MenuItem>
    </Menu>
  );
}
