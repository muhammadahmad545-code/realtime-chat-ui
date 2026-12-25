import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Problem from '../components/Problem';
import RoomTile from '../components/RoomTile';
import Shell from '../components/Shell';
import { useChat } from '../lib/chat';
import { titleOf } from '../lib/messages';
import type { RoomInfo } from '../lib/types';
import { useLoad } from '../lib/useLoad';

/** Where an invitation link leads. */
export default function InvitePage() {
  const { code = '' } = useParams();
  const { call } = useChat();
  const navigate = useNavigate();
  const path = `/invites/${encodeURIComponent(code)}`;
  const {
    data: room,
    error,
    status,
    reload,
  } = useLoad<RoomInfo & { joined: boolean }>(path);
  // Anything else, such as a lost connection, says nothing about the link.
  const broken = status === 404 || status === 400;
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  const join = async () => {
    setBusy(true);
    try {
      const { name } = await call<{ name: string }>(path, { method: 'POST' });
      navigate(`/chat/${name}`, { replace: true });
    } catch (failed) {
      setProblem((failed as Error).message);
      setBusy(false);
    }
  };

  return (
    <Shell title="Invitation">
      <main className="mx-auto flex h-full max-w-md flex-col items-start justify-center overflow-y-auto p-6">
        {error && !broken && <Problem text={error} onRetry={reload} />}
        {error && broken && (
          <>
            <h1 className="text-3xl font-bold">
              This invitation does not work
            </h1>
            <p role="alert" className="text-soft mt-2">
              The link may have been replaced by a new one. Ask the person who
              sent it for another.
            </p>
            <Link to="/discover" className="button mt-6">
              Find public groups
            </Link>
          </>
        )}
        {!room && !error && (
          <p role="status" className="text-soft">
            Opening the invitation…
          </p>
        )}
        {room && (
          <>
            <RoomTile room={room} size={80} />
            <p className="text-soft mt-5">You are invited to</p>
            <h1 className="text-4xl font-bold wrap-anywhere">
              {titleOf({ ...room, person: null })}
            </h1>
            {room.description && (
              <p dir="auto" className="mt-2 wrap-anywhere">
                {room.description}
              </p>
            )}
            <p className="text-soft mt-2">
              {room.visibility === 'private' ? 'Private' : 'Public'} group with{' '}
              {room.memberCount} {room.memberCount === 1 ? 'member' : 'members'}
            </p>
            {problem && (
              <p role="alert" className="text-danger mt-4">
                {problem}
              </p>
            )}
            <button
              className="button mt-6 w-full"
              onClick={() => void join()}
              disabled={busy}
            >
              {room.joined ? 'Open the group' : 'Join the group'}
            </button>
            <Link
              to="/"
              replace
              className="button-plain mt-2 w-full justify-center"
            >
              Not now
            </Link>
          </>
        )}
      </main>
    </Shell>
  );
}
