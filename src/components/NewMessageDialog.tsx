import { Link } from 'react-router-dom';
import { useChat } from '../lib/chat';
import { useOpenDirect } from '../lib/direct';
import type { User } from '../lib/types';
import { useLoad } from '../lib/useLoad';
import Dialog from './Dialog';
import PeopleSearch from './PeopleSearch';

/** Pick someone to write to. Groups have their own places: the menu, and Discover. */
export default function NewMessageDialog({ onClose }: { onClose: () => void }) {
  const { me } = useChat();
  const openDirect = useOpenDirect();
  const { data: known } = useLoad<User[]>('/users/me/known');
  return (
    <Dialog title="New chat" onClose={onClose}>
      <div className="min-h-96">
        <PeopleSearch
          label="Who do you want to write to?"
          autoFocus
          alone={known?.length === 0}
          suggested={
            known ? [...known, { ...me, name: `${me.name} (you)` }] : []
          }
          nobody={
            <Link to="/settings/invite" className="link" onClick={onClose}>
              Invite a friend
            </Link>
          }
        >
          {(user) => {
            const mine = user.username === me.username;
            return (
              <button
                // The whole row can be pressed.
                className="button-quiet button-small whole-row"
                aria-label={
                  mine ? 'Write notes to yourself' : `Message ${user.name}`
                }
                onClick={async () => {
                  if (await openDirect(user.username)) onClose();
                }}
              >
                {mine ? 'Notes' : 'Message'}
              </button>
            );
          }}
        </PeopleSearch>
      </div>
    </Dialog>
  );
}
