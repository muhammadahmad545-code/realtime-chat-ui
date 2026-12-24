import { useId, useState } from 'react';
import { useChat } from '../lib/chat';
import { KEEP_TIMES } from '../lib/messages';
import type { RoomDetails } from '../lib/types';
import { useUi } from '../lib/ui';

/** Lets the messages of a chat disappear by themselves. */
export default function TimerChoice({ room }: { room: RoomDetails }) {
  const { call } = useChat();
  const { attempt } = useUi();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const change = async (hours: number) => {
    setBusy(true);
    // The new choice arrives live, like for everyone else here.
    await attempt(
      () =>
        call(`/rooms/${room.name}/timer`, { method: 'PUT', body: { hours } }),
      hours
        ? `New messages disappear after ${KEEP_TIMES[hours]}`
        : 'New messages stay for good',
    );
    setBusy(false);
  };
  return (
    <section>
      <label className="label" htmlFor={id}>
        New messages disappear
      </label>
      <select
        id={id}
        className="field"
        value={room.keepHours}
        disabled={busy}
        onChange={(event) => void change(Number(event.target.value))}
      >
        <option value={0}>Never</option>
        {Object.entries(KEEP_TIMES).map(([hours, text]) => (
          <option key={hours} value={hours}>
            After {text}
          </option>
        ))}
      </select>
      <p className="text-soft mt-1.5 text-sm">
        They are deleted for everyone, with their pictures and recordings. What
        was written before stays.
      </p>
    </section>
  );
}
