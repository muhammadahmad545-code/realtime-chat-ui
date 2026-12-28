import { Square, Trash2 } from 'lucide-react';
import { duration } from '../lib/dates';
import SendButton from './SendButton';

/** Takes the place of the text box while the microphone is on. */
export default function Recording({
  seconds,
  onDrop,
  onStop,
  onSend,
}: {
  /** Null until the microphone is ready. */
  seconds: number | null;
  onDrop: () => void;
  onStop: () => void;
  onSend: () => void;
}) {
  return (
    <div className="write-box flex items-center gap-1">
      <button
        type="button"
        className="icon-button"
        aria-label="Delete recording"
        onClick={onDrop}
      >
        <Trash2 size={20} />
      </button>
      <p className="flex flex-1 items-center gap-2.5 px-1 font-medium">
        <span
          aria-hidden="true"
          className={`size-3 animate-pulse rounded-full ${seconds === null ? 'bg-soft' : 'bg-danger'}`}
        />
        <span role="status">
          {seconds === null ? 'Starting the microphone…' : 'Recording'}
        </span>
        {seconds !== null && (
          <span className="tabular-nums" aria-hidden="true">
            {duration(seconds)}
          </span>
        )}
      </p>
      {seconds !== null && (
        <>
          <button
            type="button"
            className="icon-button"
            aria-label="Stop and listen"
            // The button that started it is gone.
            autoFocus
            onClick={onStop}
          >
            <Square size={18} fill="currentColor" />
          </button>
          <SendButton
            type="button"
            aria-label="Send recording"
            onClick={onSend}
          />
        </>
      )}
    </div>
  );
}
