import type { User } from '../lib/types';
import { useLoad } from '../lib/useLoad';
import Dialog from './Dialog';
import PeopleSearch from './PeopleSearch';

/** Picks someone to introduce in a chat. */
export default function ContactDialog({
  title,
  except,
  onClose,
  onSend,
}: {
  title: string;
  /** They know this one already. */
  except?: string;
  onClose: () => void;
  onSend: (person: User) => void;
}) {
  const { data: known } = useLoad<User[]>('/users/me/known');
  return (
    <Dialog title="Send a contact" onClose={onClose}>
      <div className="min-h-96">
        <PeopleSearch
          label={`Whose contact do you want to send to ${title}?`}
          autoFocus
          suggested={known?.filter(({ username }) => username !== except)}
        >
          {(user) => (
            <button
              className="button-quiet px-3 text-sm whole-row"
              aria-label={`Send ${user.name}`}
              onClick={() => {
                onSend(user);
                onClose();
              }}
            >
              Send
            </button>
          )}
        </PeopleSearch>
      </div>
    </Dialog>
  );
}
