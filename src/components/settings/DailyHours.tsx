import { useEffect, useEffectEvent, useId, useState } from 'react';
import { useChat } from '../../lib/chat';
import {
  fromTimeField,
  placeOf,
  toTimeField,
  zoneHere,
  type QuietHours,
} from '../../lib/quiet';
import { useUi } from '../../lib/ui';
import { useLastChoice } from '../../lib/useLastChoice';
import { SwitchRow } from './Parts';

/** From ten in the evening until seven. */
const NIGHT = { from: 22 * 60, to: 7 * 60 };

/** The same hours of every day without notifications. */
export default function DailyHours() {
  const { call, quietHours, setQuietHours } = useChat();
  const { attempt } = useUi();
  const [hours, choose] = useLastChoice<QuietHours | null>(quietHours, (next) =>
    attempt(async () => {
      const now = await call<{ quietHours: QuietHours | null }>(
        '/push/quiet',
        next ? { method: 'PUT', body: next } : { method: 'DELETE' },
      );
      setQuietHours(now.quietHours);
    }),
  );
  return (
    <div>
      <SwitchRow
        title="Quiet hours every day"
        text="For example at night. No sound, no notification, and calls do not ring."
        on={!!hours}
        onChange={(on) => choose(on ? { ...NIGHT, zone: zoneHere() } : null)}
      />
      {hours && (
        <div className="mt-4 flex flex-wrap gap-4">
          {(['from', 'to'] as const).map((end) => (
            <TimeField
              key={end}
              label={end === 'from' ? 'From' : 'To'}
              minutes={hours[end]}
              onChange={(minutes) =>
                choose({ ...hours, [end]: minutes, zone: zoneHere() })
              }
            />
          ))}
        </div>
      )}
      {hours && hours.zone !== zoneHere() && (
        <p className="mt-3 text-sm">
          These are times in {placeOf(hours.zone)}.{' '}
          <button
            className="link"
            onClick={() => choose({ ...hours, zone: zoneHere() })}
          >
            Use the time in {placeOf(zoneHere())}
          </button>
        </p>
      )}
    </div>
  );
}

/** A press on "back" soon after must not lose it, so it does not wait for long. */
const SAVE_AFTER_MS = 800;

function TimeField({
  label,
  minutes,
  onChange,
}: {
  label: string;
  minutes: number;
  onChange: (minutes: number) => void;
}) {
  const id = useId();
  /** What is being typed, until it is saved. */
  const [typed, setTyped] = useState<string | null>(null);
  const save = () => {
    if (typed === null) return;
    const next = fromTimeField(typed);
    if (next !== null && next !== minutes) onChange(next);
    setTyped(null);
  };
  const saveNow = useEffectEvent(save);
  useEffect(() => {
    // Not while the time is still incomplete.
    if (!typed) return;
    const wait = setTimeout(() => saveNow(), SAVE_AFTER_MS);
    return () => clearTimeout(wait);
  }, [typed]);
  // Also when the page is left in the meantime.
  useEffect(() => () => saveNow(), []);
  return (
    <div className="w-36">
      <label htmlFor={id} className="label">
        {label}
      </label>
      <input
        id={id}
        type="time"
        className="field"
        value={typed ?? toTimeField(minutes)}
        onChange={({ target }) => setTyped(target.value)}
        onBlur={save}
      />
    </div>
  );
}
