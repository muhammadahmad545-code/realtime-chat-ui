import { Copy, QrCode as QrIcon, RefreshCw, Share2 } from 'lucide-react';
import { useState } from 'react';
import { useChat } from '../lib/chat';
import type { RoomDetails, User } from '../lib/types';
import { useCopy, useUi } from '../lib/ui';
import { useLoad } from '../lib/useLoad';
import Dialog from './Dialog';
import PeopleSearch from './PeopleSearch';
import QrCode from './QrCode';

/** Find someone and invite them; the people who run the room also get a link. */
export default function InviteSection({ room }: { room: RoomDetails }) {
  const { call } = useChat();
  const { attempt } = useUi();
  const [invited, setInvited] = useState<string[]>([]);
  const here = new Set(room.members.map((m) => m.user.username));

  const invite = async (user: User) => {
    const sent = await attempt(
      () =>
        call(`/rooms/${room.name}/invitations`, {
          method: 'POST',
          body: { username: user.username },
        }),
      `${user.name} is invited`,
    );
    if (sent) setInvited((list) => [...list, user.username]);
  };

  return (
    <section aria-label="Invite people">
      <PeopleSearch label="Invite someone">
        {(user) =>
          here.has(user.username) ? (
            <span className="text-soft text-sm">Is here</span>
          ) : invited.includes(user.username) ? (
            <span className="text-soft text-sm">Invited</span>
          ) : (
            <button
              className="button-quiet px-3 text-sm"
              onClick={() => void invite(user)}
              aria-label={`Invite ${user.name}`}
            >
              Invite
            </button>
          )
        }
      </PeopleSearch>
      {room.role !== 'member' && <InviteLink room={room.name} />}
    </section>
  );
}

function InviteLink({ room }: { room: string }) {
  const { call } = useChat();
  const { attempt, confirm } = useUi();
  const copy = useCopy();
  const { data, error, reload } = useLoad<{ code: string }>(
    `/rooms/${room}/invite`,
  );
  const [scanning, setScanning] = useState(false);
  const link = data ? `${location.origin}/invite/${data.code}` : '';

  const renew = async () => {
    const yes = await confirm({
      title: 'Make a new link?',
      text: 'The old link stops working for everyone who has it.',
      action: 'Make new link',
    });
    if (!yes) return;
    const done = await attempt(
      () => call(`/rooms/${room}/invite`, { method: 'POST' }),
      'The old link no longer works',
    );
    if (done) reload();
  };

  return (
    <div className="mt-5">
      <label className="label" htmlFor="invite-link">
        Invitation link
      </label>
      <div className="flex gap-1">
        <input
          id="invite-link"
          className="field min-w-0 text-sm"
          readOnly
          value={error || link}
          onFocus={(event) => event.target.select()}
        />
        <button
          className="icon-button"
          onClick={() => void copy(link, 'Link copied')}
          disabled={!link}
          aria-label="Copy link"
          title="Copy link"
        >
          <Copy size={19} />
        </button>
        <button
          className="icon-button"
          onClick={() => setScanning(true)}
          disabled={!link}
          aria-label="Show as a QR code"
          title="Show as a QR code"
        >
          <QrIcon size={19} />
        </button>
        {'share' in navigator && (
          <button
            className="icon-button"
            // Closing the list of apps without choosing one is not a problem.
            onClick={() =>
              void navigator
                .share({ title: `Join #${room}`, url: link })
                .catch(() => {})
            }
            disabled={!link}
            aria-label="Send link"
            title="Send link"
          >
            <Share2 size={19} />
          </button>
        )}
        <button
          className="icon-button"
          onClick={() => void renew()}
          disabled={!link}
          aria-label="Make a new link"
          title="Make a new link"
        >
          <RefreshCw size={19} />
        </button>
      </div>
      <p className="text-soft mt-1.5 text-sm">
        Copy it and send it to people however you like. Anyone with an account
        and this link can join.
      </p>
      {scanning && link && (
        <Dialog title={`Join #${room}`} onClose={() => setScanning(false)}>
          <QrCode text={link} label={`QR code for joining #${room}`} />
          <p className="text-soft mt-4 text-center">
            Let someone point the camera of their phone at this code.
          </p>
        </Dialog>
      )}
    </div>
  );
}
