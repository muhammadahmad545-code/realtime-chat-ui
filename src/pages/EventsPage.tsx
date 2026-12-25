import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ChatPicker from '../components/ChatPicker';
import ComingUp from '../components/ComingUp';
import Dialog from '../components/Dialog';
import Shell, { Page } from '../components/Shell';

/** What is planned in all your chats. */
export default function EventsPage() {
  const navigate = useNavigate();
  const [choosing, setChoosing] = useState(false);
  return (
    <Shell title="Events">
      <Page
        title="Events"
        action={
          <button className="button" onClick={() => setChoosing(true)}>
            <Plus size={18} aria-hidden="true" /> New event
          </button>
        }
      >
        <ComingUp alone />
      </Page>
      {choosing && (
        <Dialog title="In which chat?" onClose={() => setChoosing(false)}>
          <p className="text-soft mb-4">
            Everyone in that chat sees the event and can say if they come.
          </p>
          <ChatPicker>
            {({ name }, title) => (
              <button
                className="button-quiet whole-row px-3 text-sm"
                aria-label={`Make an event in ${title}`}
                onClick={() =>
                  navigate(`/chat/${name}`, {
                    state: { came: true, plan: true },
                  })
                }
              >
                Choose
              </button>
            )}
          </ChatPicker>
        </Dialog>
      )}
    </Shell>
  );
}
