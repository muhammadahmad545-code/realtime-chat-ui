import { BellOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useChat } from '../../lib/chat';
import { useChoice } from '../../lib/choices';
import { atHour, isAhead, untilTime } from '../../lib/dates';
import {
  canNotify,
  notificationsOn,
  shareHiding,
  turnOffNotifications,
  turnOnNotifications,
} from '../../lib/desktop-notifications';
import { isApplePhone, isInstalled } from '../../lib/install';
import { stopPush, syncPush, type PushSettings } from '../../lib/push';
import { useUi } from '../../lib/ui';
import { useMinute } from '../../lib/useMinute';
import DailyHours from './DailyHours';
import { Section, SwitchRow } from './Parts';
import Sounds from './Sounds';

export default function NotificationSettings() {
  return (
    <>
      <Section title="On this device">
        <Notifications />
      </Section>
      <Sounds />
      <Section
        title="Times without notifications"
        text="On all your devices. You still get your own reminders, and new messages still show in your chat list."
      >
        <Pause />
        <DailyHours />
      </Section>
      <p className="text-soft mt-8">
        To mute one chat only, or to give it a sound of its own, open its menu
        in the list or its info.
      </p>
    </>
  );
}

function Notifications() {
  const { call } = useChat();
  const [on, setOn] = useState(notificationsOn);
  const [hides, setHides] = useChoice('hideText');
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
      <div>
        <SwitchRow
          title="Show notifications on this device"
          text={
            always
              ? 'You also get them when Realtime Chat is closed, if your browser is running.'
              : on && always === false
                ? 'In this browser you only get them while Realtime Chat is open in a tab.'
                : 'You are told about new messages, also when you are looking at something else.'
          }
          on={on}
          onChange={() => void toggle()}
        />
        {problem && (
          <p role="alert" className="text-danger mt-2">
            {problem}
          </p>
        )}
      </div>
      <SwitchRow
        title="Hide what messages say"
        text="Notifications then only show who wrote to you. Good when others can see your screen."
        on={hides}
        onChange={(next) => {
          setHides(next);
          void shareHiding();
        }}
      />
    </>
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
    <div>
      <h3 className="font-semibold">Pause</h3>
      {paused ? (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <p className="flex items-center gap-2">
            <BellOff size={18} aria-hidden="true" />
            No notifications until {untilTime(pausedUntil)}
          </p>
          <button
            className="button-quiet px-3 text-sm"
            onClick={() => pause(0, 'Notifications are on again')}
          >
            Turn on again
          </button>
        </div>
      ) : (
        <div className="mt-2 flex flex-wrap gap-2">
          {button('For one hour', () => 60)}
          {button('For 8 hours', () => 8 * 60)}
          {button('Until 9 in the morning', untilMorning)}
        </div>
      )}
    </div>
  );
}
