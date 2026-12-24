import { useChat } from '../lib/chat';
import { useOpenDirect } from '../lib/direct';
import Dialog from './Dialog';
import PeopleSearch from './PeopleSearch';

/** Pick someone to write to. */
export default function NewMessageDialog({ onClose }: { onClose: () => void }) {
  const { me } = useChat();
  const openDirect = useOpenDirect();
  return (
    <Dialog title="New message" onClose={onClose}>
      <div className="min-h-72">
        <PeopleSearch label="Who do you want to write to?" autoFocus>
          {(user) =>
            user.username === me.username ? (
              <span className="text-soft text-sm">You</span>
            ) : (
              <button
                // The whole row can be pressed.
                className="button-quiet px-3 text-sm after:absolute after:inset-0"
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
