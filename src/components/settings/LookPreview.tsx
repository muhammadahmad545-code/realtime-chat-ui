import { CheckCheck } from 'lucide-react';
import { useChoice } from '../../lib/choices';
import { clockTime } from '../../lib/dates';
import Avatar from '../Avatar';

const EVENING = new Date(2026, 0, 1, 17, 30).toISOString();
const FRIEND = { username: 'friend', name: 'A friend', avatar: null };

/** What a chat looks like now. It stays in sight while you choose. */
export default function LookPreview() {
  useChoice('clock');
  return (
    <div
      role="img"
      aria-label="How your chats look now"
      className="look-preview border-line shadow-card bg-canvas sticky top-0 z-10 mb-7 overflow-hidden rounded-2xl border"
    >
      <div className="backdrop px-3.5 py-3">
        <div className="flex gap-2.5">
          <span className="self-end">
            <Avatar user={FRIEND} size={32} />
          </span>
          <div className="min-w-0">
            <p className="on-backdrop mb-1 w-fit text-sm font-semibold">
              {FRIEND.name}
            </p>
            <p className="bubble bubble-theirs w-fit rounded-bl-(--corner-end) px-3.5 py-2">
              This is a message that comes in
            </p>
          </div>
        </div>
        <div className="tight:mt-1.5 mt-3 flex flex-col items-end">
          <p className="bubble bubble-mine rounded-br-(--corner-end) px-3.5 py-2">
            And this is what you write
          </p>
          <p className="on-backdrop text-soft tight:mt-0.5 mt-1 flex items-center gap-1 text-xs">
            {clockTime(EVENING)} <CheckCheck size={15} /> Seen
          </p>
        </div>
      </div>
    </div>
  );
}
