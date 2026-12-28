import { BellOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useChat } from '../../lib/chat';
import { atHour, isAhead, untilTime } from '../../lib/dates';
import {
  canNotify,
  notificationsOn,
  turnOffNotifications,
  turnOnNotifications,
} from '../../lib/desktop-notifications';
import { isApplePhone, isInstalled } from '../../lib/install';
import { stopPush, syncPush, type PushSettings } from '../../lib/push';
import { setSound, soundOn } from '../../lib/sound';
import { useUi } from '../../lib/ui';
import { useMinute } from '../../lib/useMinute';
import SwitchInput from '../SwitchInput';

export default function NotificationSettings() {
  return (
    <>
      <Notifications />
      <Sound />
      <Pause />
      <p className="text-soft mt-6">
        To mute one chat only, open its menu in the list or its info.
      </p>
    </>
  );
}

function Notifications() {
  const { call } = useChat();
  const [on, setOn] = useState(notificationsOn);
  /** Do they also come while the website is closed? Null while asking. */
  const [always, setAlways] = useState<boolean | null>(null);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    if (!on) return;
    let open = true;
    call<PushSettings>('/push')
      .then((settings) => syncPush(call, settings))
      .catch(() => false)
      .then((works) => open && setAlways(works));
    return () => {
      open = false;
    };
  }, [on, call]);
  if (!canNotify()) {
    return (
      <p className="text-soft">
        {isApplePhone() && !isInstalled()
          ? 'On an iPhone or iPad, first put Realtime Chat on your home screen: press Share in Safari, then “Add to Home Screen”. Open it from there and come back to this page.'
          : 'This browser does not support notifications.'}
      </p>
    );
  }
  const toggle = async () => {
    if (on) {
      turnOffNotifications();
      setAlways(null);
      void stopPush();
      call('/push', { method: 'DELETE' }).catch(() => {});
    } else {
      const refused = await turnOnNotifications();
      setProblem(refused);
      if (refused) return;
    }
    setOn(!on);
  };
  return (
    <>
      <label className="relative flex cursor-pointer items-center gap-3">
        <SwitchInput on={on} onChange={() => void toggle()} />
        <span className="font-semibold">Show notifications on this device</span>
      </label>
      <p className="text-soft mt-2 text-sm">
        {always
          ? 'They also come when Realtime Chat is closed, as long as your browser may run.'
          : on && always === false
            ? 'In this browser they only come while Realtime Chat is open in a tab, also when you are looking at something else.'
            : 'You are told about new messages, also when you are looking at something else.'}
      </p>
      {problem && (
        <p role="alert" className="text-danger mt-2">
          {problem}
        </p>
      )}
    </>
  );
}

function Sound() {
  const [on, setOn] = useState(soundOn);
  return (
    <div className="mt-6">
      <label className="relative flex cursor-pointer items-center gap-3">
        <SwitchInput
          on={on}
          onChange={(next) => {
            setSound(next);
            setOn(next);
          }}
        />
        <span className="font-semibold">Play a sound for new messages</span>
      </label>
      <p className="text-soft mt-2 text-sm">
        While Realtime Chat is open. Not for the chat you are reading, and not
        for chats you muted.
      </p>
    </div>
  );
}

/** Minutes until it is nine in the morning again. */
const untilMorning = () => {
  const today = atHour(9, 0);
  const nine = isAhead(today) ? today : atHour(9, 1);
  return Math.ceil((nine.getTime() - Date.now()) / 60_000);
};

function Pause() {
  const { call, pausedUntil, setPausedUntil } = useChat();
  const { attempt } = useUi();
  useMinute();
  const paused = !!pausedUntil && isAhead(new Date(pausedUntil));
  const pause = (minutes: number, done: string) =>
    void attempt(async () => {
      const now = await call<Pick<PushSettings, 'pausedUntil'>>('/push/pause', {
        method: 'PUT',
        body: { minutes },
      });
      setPausedUntil(now.pausedUntil);
    }, done);
  const button = (text: string, minutes: () => number) => (
    <button
      className="button-quiet px-3 text-sm"
      onClick={() => pause(minutes(), 'Notifications are paused')}
    >
      {text}
    </button>
  );
  return (
    <div className="mt-6">
      <h2 className="font-semibold">Pause on all your devices</h2>
      {paused ? (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <p className="flex items-center gap-2">
            <BellOff size={18} aria-hidden="true" />
            Quiet until {untilTime(pausedUntil)}
          </p>
          <button
            className="button-quiet px-3 text-sm"
            onClick={() => pause(0, 'Notifications come again')}
          >
            End the pause
          </button>
        </div>
      ) : (
        <div className="mt-2 flex flex-wrap gap-2">
          {button('For one hour', () => 60)}
          {button('For 8 hours', () => 8 * 60)}
          {button('Until 9 in the morning', untilMorning)}
        </div>
      )}
      <p className="text-soft mt-2 text-sm">
        Your own reminders still come. New messages show in your list as usual.
      </p>
    </div>
  );
}
