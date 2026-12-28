import { useChat } from '../lib/chat';
import type { NewMessage, User } from '../lib/types';
import BillDialog from './BillDialog';
import ChecklistDialog from './ChecklistDialog';
import ContactDialog from './ContactDialog';
import EventDialog from './EventDialog';
import GameDialog from './GameDialog';
import LocationDialog from './LocationDialog';
import PollDialog from './PollDialog';

export type Made =
  'event' | 'poll' | 'list' | 'game' | 'bill' | 'location' | 'contact';

/** The form for a message that is more than text. */
export default function MakeDialog({
  what,
  title,
  direct,
  other,
  everyone,
  onClose,
  onSend,
}: {
  what: Made;
  /** What the group or person is called. */
  title: string;
  direct: boolean;
  /** The username of the other person, when there is only one. */
  other?: string;
  everyone: User[];
  onClose: () => void;
  onSend: (parts: Partial<NewMessage>) => void;
}) {
  const { me } = useChat();
  const chat = { title, direct, onClose };
  switch (what) {
    case 'event':
      return (
        <EventDialog
          {...chat}
          onCreate={(content, event) => onSend({ content, event })}
        />
      );
    case 'poll':
      return (
        <PollDialog
          {...chat}
          onCreate={(content, poll) => onSend({ content, poll })}
        />
      );
    case 'list':
      return (
        <ChecklistDialog
          {...chat}
          onCreate={(content, list) => onSend({ content, list })}
        />
      );
    case 'game':
      return <GameDialog {...chat} onStart={(game) => onSend({ game })} />;
    case 'location':
      return (
        <LocationDialog {...chat} onSend={(location) => onSend({ location })} />
      );
    case 'bill':
      return (
        <BillDialog
          people={everyone}
          me={me.username}
          onClose={onClose}
          onCreate={(content, bill) => onSend({ content, bill })}
        />
      );
    case 'contact':
      return (
        <ContactDialog
          title={title}
          except={other}
          onClose={onClose}
          onSend={(contact) => onSend({ contact })}
        />
      );
  }
}
