import { useBlock } from '../lib/direct';
import { GONE } from '../lib/messages';
import type { User } from '../lib/types';

/** Takes the place of the message box when nothing can be sent. */
export default function CannotWrite({ person }: { person: User }) {
  const block = useBlock();
  const gone = person.username === GONE;
  return (
    <div className="closed-box flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
      <p>
        {gone
          ? 'This person deleted their account. You can still read the messages.'
          : `You blocked ${person.name}.`}
      </p>
      {!gone && (
        <button
          className="button-quiet"
          onClick={() => void block(person, false)}
        >
          Unblock
        </button>
      )}
    </div>
  );
}
