import { QrCode as QrIcon, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useChat } from '../lib/chat';
import { titleOf } from '../lib/messages';
import type { RoomDetails, User } from '../lib/types';
import { useUi } from '../lib/ui';
import { useLoad } from '../lib/useLoad';
import Dialog from './Dialog';
import PeopleSearch from './PeopleSearch';
import QrCode from './QrCode';
import ShareLink from './ShareLink';

/** Find someone and invite them; the people who run the group also get a link. */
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
      {room.role !== 'member' && (
        <InviteLink room={room.name} title={titleOf(room)} />
      )}
    </section>
  );
}

function InviteLink({ room, title }: { room: string; title: string }) {
  const { call } = useChat();
  const { attempt, confirm } = useUi();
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
      <ShareLink
        id="invite-link"
        label="Invitation link"
        link={link}
        problem={error}
        title={`Join ${title}`}
      >
        <button
          className="icon-button"
          onClick={() => setScanning(true)}
          disabled={!link}
          aria-label="Show as a QR code"
          title="Show as a QR code"
        >
          <QrIcon size={19} />
        </button>
        <button
          className="icon-button"
          onClick={() => void renew()}
          disabled={!link}
          aria-label="Make a new link"
          title="Make a new link"
        >
          <RefreshCw size={19} />
        </button>
      </ShareLink>
      <p className="text-soft mt-1.5 text-sm">
        Copy it and send it to people however you like. Anyone with an account
        and this link can join.
      </p>
      {scanning && link && (
        <Dialog title={`Join ${title}`} onClose={() => setScanning(false)}>
          <QrCode text={link} label={`QR code for joining ${title}`} />
          <p className="text-soft mt-4 text-center">
            Let someone point the camera of their phone at this code.
          </p>
        </Dialog>
      )}
    </div>
  );
}
