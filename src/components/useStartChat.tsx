import { useState, type ComponentProps } from 'react';
import CreateRoomDialog from './CreateRoomDialog';
import NewMessageDialog from './NewMessageDialog';

type GroupStart = Omit<ComponentProps<typeof CreateRoomDialog>, 'onClose'>;

/** Opens the dialogs for a new chat or a new group, from anywhere in the app. */
export function useStartChat() {
  const [open, setOpen] = useState<'chat' | GroupStart | null>(null);
  const close = () => setOpen(null);
  return {
    newChat: () => setOpen('chat'),
    newGroup: (start: GroupStart = {}) => setOpen(start),
    dialogs:
      open === 'chat' ? (
        <NewMessageDialog onClose={close} />
      ) : (
        open && <CreateRoomDialog {...open} onClose={close} />
      ),
  };
}
