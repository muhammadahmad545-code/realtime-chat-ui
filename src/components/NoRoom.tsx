import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useChat } from '../lib/chat';
import { isDirect, sentence } from '../lib/messages';
import type { Problem } from '../lib/useRoom';
import RoomTile from './RoomTile';

/** Full, closed to you, or not there at all. */
export default function NoRoom({
  name,
  title,
  problem,
  onRetry,
}: {
  name: string;
  /** Empty when it is not in your list. */
  title: string;
  problem: Problem;
  onRetry: () => void;
}) {
  const { call } = useChat();
  const [refused, setRefused] = useState('');
  const [busy, setBusy] = useState(false);
  const missing = problem.status === 404;
  const join = async () => {
    setBusy(true);
    try {
      await call(`/rooms/${name}/join`, { method: 'POST' });
      onRetry();
    } catch (error) {
      setRefused((error as Error).message);
      setBusy(false);
    }
  };
  if (isDirect(name)) {
    return (
      <div className="m-auto flex h-full max-w-md flex-col items-start justify-center p-6">
        <h2 className="text-3xl font-bold">
          {missing ? 'Chat not found' : 'This did not work'}
        </h2>
        <p className="text-soft mt-2" role="alert">
          {missing
            ? 'It was deleted, or it belongs to other people.'
            : sentence(problem.message)}
        </p>
        <Link to="/" className="button mt-6">
          Your chats
        </Link>
      </div>
    );
  }
  return (
    <div className="m-auto flex h-full max-w-md flex-col items-start justify-center p-6">
      <RoomTile room={{ name, icon: '' }} size={64} />
      <h2 className="mt-4 text-3xl font-bold">
        {missing ? 'Group not found' : title || 'You are not in this group'}
      </h2>
      <p className="text-soft mt-2" role="alert">
        {missing
          ? 'It was deleted, or it is private. To join a private group, ask an admin for an invitation.'
          : refused
            ? sentence(refused)
            : 'Join the group to read and write here.'}
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        {!missing && (
          <button
            className="button"
            disabled={busy}
            onClick={() => void join()}
          >
            {refused ? 'Try again' : 'Join the group'}
          </button>
        )}
        <Link to="/discover" className="button-quiet">
          Find public groups
        </Link>
        <Link to="/" replace className="button-quiet md:hidden">
          Your chats
        </Link>
      </div>
    </div>
  );
}
