import { Bell } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useChoice } from '../lib/choices';
import { untilTime } from '../lib/dates';
import { titleOf } from '../lib/messages';
import { trySound } from '../lib/sound';
import { SOUNDS, type SoundName } from '../lib/sounds';
import type { Notify, RoomDetails, RoomSummary } from '../lib/types';
import { useUi } from '../lib/ui';
import { useChoices, useNotify } from '../lib/useNotify';
import Dialog from './Dialog';
import SoundSelect from './SoundSelect';

const HOUR = 60;
const TIMES: [string, number | undefined][] = [
  ['8 hours', 8 * HOUR],
  ['1 week', 7 * 24 * HOUR],
  ['Always', undefined],
];

/** What a chat tells you now, in a few words. */
export const notifyText = (notify: Notify, quietUntil: string | null) =>
  notify === 'off'
    ? quietUntil
      ? `Muted until ${untilTime(quietUntil)}`
      : 'Muted'
    : notify === 'mentions'
      ? 'Only mentions and replies'
      : 'Every message';

/** Mutes a chat for a time or for good. In a group, mentions can still come through. */
export default function MuteDialog({
  room,
  onClose,
}: {
  room: RoomDetails | RoomSummary;
  onClose: () => void;
}) {
  const { notify, quietUntil, change } = useNotify(room);
  const { toast } = useUi();
  const choose = (next: Notify, done: string, minutes?: number) => {
    onClose();
    void change(next, minutes);
    toast(done);
  };
  const title = titleOf(room);
  return (
    <Dialog title="Notifications" onClose={onClose}>
      <p className="text-soft mb-4">
        {title}: {notifyText(notify, quietUntil).toLowerCase()}. New messages
        always show in your list, and nobody else sees what you choose.
      </p>
      {notify !== 'all' && (
        <button
          className="button mb-4 w-full"
          onClick={() => choose('all', `${title} is not muted any more`)}
        >
          <Bell size={18} aria-hidden="true" /> Notify me about every message
        </button>
      )}
      {!room.person && notify !== 'mentions' && (
        <button
          className="button-quiet mb-4 w-full"
          onClick={() =>
            choose('mentions', `${title} only tells you about mentions`)
          }
        >
          Only mentions and replies
        </button>
      )}
      <h3 className="mb-2 font-semibold">Mute for</h3>
      <div className="grid grid-cols-3 gap-2">
        {TIMES.map(([text, minutes]) => (
          <button
            key={text}
            className="button-quiet px-2"
            aria-label={`Mute: ${text}`}
            onClick={() => choose('off', `${title} is muted`, minutes)}
          >
            {text}
          </button>
        ))}
      </div>
      <SoundOfChat room={room} />
    </Dialog>
  );
}

/** So that you can hear who writes to you. */
function SoundOfChat({ room }: { room: RoomDetails | RoomSummary }) {
  const { mine, save } = useChoices(room);
  const [on] = useChoice('sound');
  const [tune] = useChoice('tune');
  return (
    <div className="border-line mt-6 border-t pt-5">
      <SoundSelect
        label="Sound of this chat"
        names={{ '': `As usual (${SOUNDS[tune]})`, ...SOUNDS }}
        chosen={mine.sound as SoundName | ''}
        onChoose={(sound) => void save({ sound })}
        onHear={(sound) => trySound(sound || tune)}
      />
      {!on && (
        <p className="text-soft mt-2 text-sm">
          Sounds are off on this device. You can turn them on in{' '}
          <Link to="/settings/notifications" className="link">
            Settings
          </Link>
          .
        </p>
      )}
    </div>
  );
}
