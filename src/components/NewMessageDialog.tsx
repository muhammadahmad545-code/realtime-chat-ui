import { Compass, UsersRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useChat } from '../lib/chat';
import { useOpenDirect } from '../lib/direct';
import Dialog from './Dialog';
import PeopleSearch from './PeopleSearch';

/** Pick someone to write to, or go on to a group. */
export default function NewMessageDialog({
  onClose,
  onNewGroup,
}: {
  onClose: () => void;
  onNewGroup: () => void;
}) {
  const { me } = useChat();
  const openDirect = useOpenDirect();
  const navigate = useNavigate();
  return (
    <Dialog title="New chat" onClose={onClose}>
      <div className="mb-4 grid gap-2 sm:grid-cols-2">
        <button className="button-quiet" onClick={onNewGroup}>
          <UsersRound size={19} aria-hidden="true" /> New group
        </button>
        <button
          className="button-quiet"
          onClick={() => {
            onClose();
            navigate('/discover', { state: { back: 'your chats' } });
          }}
        >
          <Compass size={19} aria-hidden="true" /> Public groups
        </button>
      </div>
      <div className="min-h-72">
        <PeopleSearch label="Who do you want to write to?" autoFocus>
          {(user) =>
            user.username === me.username ? (
              <span className="text-soft text-sm">You</span>
            ) : (
              <button
                // The whole row can be pressed.
                className="button-quiet px-3 text-sm whole-row"
                aria-label={`Message ${user.name}`}
                onClick={async () => {
                  if (await openDirect(user.username)) onClose();
                }}
              >
                Message
              </button>
            )
          }
        </PeopleSearch>
      </div>
    </Dialog>
  );
}
