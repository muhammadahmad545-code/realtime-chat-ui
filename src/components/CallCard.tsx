import {
  Phone,
  PhoneIncoming,
  PhoneMissed,
  PhoneOff,
  PhoneOutgoing,
  Video,
} from 'lucide-react';
import { duration } from '../lib/dates';
import { callText } from '../lib/messages';
import type { CallRecord } from '../lib/types';

/** That there was a call, and a button for the next one. */
export default function CallCard({
  call,
  mine,
  onCall,
}: {
  call: CallRecord;
  mine: boolean;
  /** Not while they cannot be called. */
  onCall?: () => void;
}) {
  const { video, seconds, result } = call;
  const missed = result === 'missed' && !mine;
  const Icon =
    result === 'answered'
      ? mine
        ? PhoneOutgoing
        : PhoneIncoming
      : missed
        ? PhoneMissed
        : PhoneOff;
  const Again = video ? Video : Phone;
  return (
    <div className="flex w-72 max-w-full items-center gap-3 p-2.5">
      <span
        aria-hidden="true"
        className={`grid size-11 shrink-0 place-items-center rounded-full ${missed ? 'bg-danger text-on-danger' : 'bg-current/12'}`}
      >
        <Icon size={20} />
      </span>
      <p className="min-w-0 flex-1 leading-tight">
        <span className="block font-semibold">{callText(call, mine)}</span>
        {result === 'answered' && (
          <span className="block text-sm tabular-nums">
            <span className="sr-only">Lasted </span>
            {duration(seconds)}
          </span>
        )}
      </p>
      {onCall && (
        <button
          className="card-button size-11 min-h-0 shrink-0 rounded-full p-0"
          aria-label={mine ? 'Call again' : 'Call back'}
          data-tip={mine ? 'Call again' : 'Call back'}
          onClick={onCall}
        >
          <Again size={18} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
