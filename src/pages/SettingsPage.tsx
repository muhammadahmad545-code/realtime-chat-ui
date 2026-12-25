import {
  BellOff,
  Download,
  Laptop,
  LogOut,
  Moon,
  Sun,
  SunMoon,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import Avatar from '../components/Avatar';
import Dialog from '../components/Dialog';
import PasswordField from '../components/PasswordField';
import Problem from '../components/Problem';
import RecoveryCode from '../components/RecoveryCode';
import SaveBar from '../components/SaveBar';
import Shell, { Page } from '../components/Shell';
import Shortcuts from '../components/Shortcuts';
import { useChat } from '../lib/chat';
import { atHour, isAhead, longDate, timeAgo, untilTime } from '../lib/dates';
import { useBlock } from '../lib/direct';
import {
  canNotify,
  notificationsOn,
  turnOffNotifications,
  turnOnNotifications,
} from '../lib/desktop-notifications';
import { preparePicture } from '../lib/picture';
import { useSession } from '../lib/session';
import { isApplePhone, isInstalled, useInstall } from '../lib/install';
import { stopPush, syncPush, type PushSettings } from '../lib/push';
import {
  BACKDROPS,
  COLOURS,
  useLook,
  type Backdrop,
  type Colour,
  type Theme,
} from '../lib/theme';
import type { Profile, User } from '../lib/types';
import { useUi } from '../lib/ui';
import { useDraft } from '../lib/useDraft';
import { useLoad } from '../lib/useLoad';
import { useMinute } from '../lib/useMinute';

export default function SettingsPage() {
  const { outbox } = useChat();
  const { signOut } = useSession();
  const { confirm } = useUi();
  const leave = async () => {
    const waiting = outbox.filter((item) => !item.sent).length;
    const yes =
      !waiting ||
      (await confirm({
        title: 'Sign out now?',
        text: `${waiting === 1 ? 'One message has' : `${waiting} messages have`} not been sent yet and would be lost.`,
        action: 'Sign out',
        danger: true,
      }));
    if (yes) signOut();
  };
  return (
    <Shell title="Settings">
      <Page
        title="You"
        action={
          <button className="button-quiet" onClick={() => void leave()}>
            <LogOut size={18} aria-hidden="true" /> Sign out
          </button>
        }
      >
        <div className="divide-line divide-y">
          <Section title="Profile" text="Everyone who can see you sees this.">
            <ProfileForm />
          </Section>
          <Section title="Look" text="Only on this device.">
            <LookChoice />
          </Section>
          <Section
            title="Notifications"
            text="How much each room tells you is set in the room itself."
          >
            <Notifications />
            <Pause />
          </Section>
          <Install />
          <Section
            title="Blocked people"
            text="They cannot message you directly or invite you."
          >
            <Blocked />
          </Section>
          <Section
            title="Password"
            text="Changing it signs out your other devices."
          >
            <PasswordForm />
          </Section>
          <Section
            title="Recovery code"
            text="It gets you back in if you forget your password."
          >
            <NewRecoveryCode />
          </Section>
          <Section
            title="Where you are signed in"
            text="Sign out anything you do not know."
          >
            <Sessions />
          </Section>
          <Section title="Keyboard" text="The same list opens with Ctrl and /.">
            <Keys />
          </Section>
          <Section title="Delete account">
            <DeleteAccount />
          </Section>
        </div>
      </Page>
    </Shell>
  );
}

function Section({
  title,
  text,
  children,
}: {
  title: string;
  text?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="grid gap-4 py-8 first:pt-2 md:grid-cols-[13rem_1fr] md:gap-8"
    >
      <div>
        <h2 className="text-xl font-bold">{title}</h2>
        {text && <p className="text-soft mt-1 text-sm">{text}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function ProfileForm() {
  const { me, call } = useChat();
  const { session, setUser } = useSession();
  const { attempt } = useUi();
  const { values, changed, change, done, reset } = useDraft('profile', {
    // An empty field means "use my username".
    name: me.name === me.username ? '' : me.name,
    status: me.status,
    bio: me.bio,
  });
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<Profile>, done: string) => {
    setBusy(true);
    const { token } = session!;
    const worked = await attempt(
      async () => setUser(await action(), token),
      done,
    );
    setBusy(false);
    return worked;
  };
  const choose = (file: File) =>
    run(async () => {
      const picture = await preparePicture(file, { square: 256 });
      URL.revokeObjectURL(picture.preview);
      const form = new FormData();
      form.append('image', picture.blob, 'avatar');
      return call<Profile>('/users/me/avatar', { method: 'PUT', body: form });
    }, 'Picture changed');
  const save = async (event: FormEvent) => {
    event.preventDefault();
    const saved = await run(
      () =>
        call<Profile>('/users/me', {
          method: 'PATCH',
          body: values,
        }),
      'Profile saved',
    );
    if (saved) done(values);
  };

  return (
    <form onSubmit={save} className="space-y-5">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar user={me} size={80} />
        <div className="flex flex-wrap gap-2">
          <label className="button-quiet relative focus-within:outline-brand cursor-pointer focus-within:outline-2">
            {me.avatar ? 'Change picture' : 'Add a picture'}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) void choose(file);
              }}
            />
          </label>
          {me.avatar && (
            <button
              type="button"
              className="button-plain"
              disabled={busy}
              onClick={() =>
                void run(
                  () => call<Profile>('/users/me/avatar', { method: 'DELETE' }),
                  'Picture removed',
                )
              }
            >
              Remove
            </button>
          )}
        </div>
      </div>
      <p>
        Your username is <strong>@{me.username}</strong>. It cannot be changed.
      </p>
      <div>
        <label className="label" htmlFor="name">
          Name
        </label>
        <input
          id="name"
          className="field"
          value={values.name}
          onChange={(event) => change({ name: event.target.value })}
          placeholder={me.username}
          maxLength={40}
          autoComplete="nickname"
        />
      </div>
      <div>
        <label className="label" htmlFor="status">
          Status
        </label>
        <input
          id="status"
          className="field"
          value={values.status}
          onChange={(event) => change({ status: event.target.value })}
          placeholder="What are you up to?"
          maxLength={60}
          autoComplete="off"
        />
      </div>
      <div>
        <label className="label" htmlFor="bio">
          About you
        </label>
        <textarea
          id="bio"
          className="field"
          rows={3}
          value={values.bio}
          onChange={(event) => change({ bio: event.target.value })}
          maxLength={200}
        />
      </div>
      <SaveBar
        text="Save profile"
        changed={changed}
        busy={busy}
        onUndo={reset}
      />
    </form>
  );
}

const THEMES: [Theme, string, LucideIcon][] = [
  ['system', 'Like my device', SunMoon],
  ['light', 'Light', Sun],
  ['dark', 'Dark', Moon],
];

const CHOICE =
  'border-line relative has-checked:border-brand has-checked:bg-tint/50 has-focus-visible:ring-brand flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border-2 px-4 py-2 font-semibold has-focus-visible:ring-2';

function LookChoice() {
  const [look, change] = useLook();
  return (
    <div className="space-y-5">
      <fieldset className="flex flex-wrap gap-2">
        <legend className="label">Light or dark</legend>
        {THEMES.map(([value, text, Icon]) => (
          <label key={value} className={CHOICE}>
            <input
              type="radio"
              name="theme"
              className="sr-only"
              checked={look.theme === value}
              onChange={() => change({ theme: value })}
            />
            <Icon size={18} aria-hidden="true" />
            {text}
          </label>
        ))}
      </fieldset>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="label">Colour</legend>
        {(Object.keys(COLOURS) as Colour[]).map((value) => (
          <label key={value} className={CHOICE}>
            <input
              type="radio"
              name="colour"
              className="sr-only"
              checked={look.colour === value}
              onChange={() => change({ colour: value })}
            />
            <span
              aria-hidden="true"
              data-colour={value}
              className="bg-mine size-5 rounded-full"
            />
            {COLOURS[value]}
          </label>
        ))}
      </fieldset>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="label">Background of your chats</legend>
        {(Object.keys(BACKDROPS) as Backdrop[]).map((value) => (
          <label key={value} className={`${CHOICE} pl-2`}>
            <input
              type="radio"
              name="backdrop"
              className="sr-only"
              checked={look.backdrop === value}
              onChange={() => change({ backdrop: value })}
            />
            <span
              aria-hidden="true"
              data-backdrop={value}
              className="border-line rounded-lg border"
            >
              <span className="backdrop block h-9 w-14 rounded-lg" />
            </span>
            {BACKDROPS[value]}
          </label>
        ))}
      </fieldset>
    </div>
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
        <input
          type="checkbox"
          role="switch"
          className="peer sr-only"
          checked={on}
          onChange={() => void toggle()}
        />
        <span
          aria-hidden="true"
          className="bg-soft peer-checked:bg-brand peer-focus-visible:outline-brand after:bg-ground relative h-7 w-12 shrink-0 rounded-full outline-offset-2 transition-colors peer-focus-visible:outline-2 after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:transition-transform peer-checked:after:translate-x-5"
        />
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

/** Minutes until it is nine in the morning again. */
const untilMorning = () => {
  const today = atHour(9, 0);
  const nine = isAhead(today) ? today : atHour(9, 1);
  return Math.ceil((nine.getTime() - Date.now()) / 60_000);
};

function Pause() {
  const { call, pausedUntil } = useChat();
  const { attempt } = useUi();
  useMinute();
  const paused = !!pausedUntil && isAhead(new Date(pausedUntil));
  const pause = (minutes: number, done: string) =>
    void attempt(
      () => call('/push/pause', { method: 'PUT', body: { minutes } }),
      done,
    );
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
      <h3 className="font-semibold">Pause on all your devices</h3>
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

/** Only where the browser can do it, and not in the installed app itself. */
function Install() {
  const install = useInstall();
  if (isInstalled() || (!install && !isApplePhone())) return null;
  return (
    <Section
      title="App"
      text="Realtime Chat on your home screen or desktop, in its own window."
    >
      {install ? (
        <button className="button-quiet" onClick={() => void install()}>
          <Download size={18} aria-hidden="true" /> Install Realtime Chat
        </button>
      ) : (
        <p className="text-soft">
          Press Share in Safari, then “Add to Home Screen”.
        </p>
      )}
    </Section>
  );
}

function Keys() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="button-quiet" onClick={() => setOpen(true)}>
        Show all keys
      </button>
      {open && (
        <Dialog title="Keyboard" onClose={() => setOpen(false)}>
          <Shortcuts />
        </Dialog>
      )}
    </>
  );
}

function Blocked() {
  const block = useBlock();
  const { data, error, reload } = useLoad<User[]>('/users/me/blocked', {
    events: ['blocked'],
  });
  if (error) return <Problem text={error} onRetry={reload} />;
  if (!data) return <p className="text-soft">Loading…</p>;
  if (!data.length) {
    return (
      <p className="text-soft">
        Nobody. To block someone, press their picture in a room.
      </p>
    );
  }
  return (
    <ul className="space-y-3">
      {data.map((user) => (
        <li key={user.username} className="flex items-center gap-3">
          <Avatar user={user} size={36} />
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate font-medium">{user.name}</span>
            <span className="text-soft block truncate text-sm">
              @{user.username}
            </span>
          </span>
          <button
            className="button-quiet px-3 text-sm"
            aria-label={`Unblock ${user.name}`}
            onClick={() => void block(user, false)}
          >
            Unblock
          </button>
        </li>
      ))}
    </ul>
  );
}

function PasswordForm() {
  const { call } = useChat();
  const { toast } = useUi();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!current || next.length < 8) {
      setError(
        'Enter your current password and a new one of at least 8 characters.',
      );
      return;
    }
    setBusy(true);
    setError('');
    try {
      await call('/auth/password', {
        method: 'POST',
        body: { password: current, newPassword: next },
      });
      setCurrent('');
      setNext('');
      toast('Password changed. Your other devices are signed out.');
    } catch (problem) {
      setError((problem as Error).message);
    }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} noValidate className="max-w-sm space-y-5">
      <PasswordField
        label="Current password"
        value={current}
        onChange={setCurrent}
      />
      <PasswordField
        label="New password"
        value={next}
        onChange={setNext}
        isNew
      />
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <button className="button" disabled={busy}>
        Change password
      </button>
    </form>
  );
}

/** Asks for the password before something that could lock you out. */
function ConfirmPassword({
  title,
  text,
  action,
  danger,
  onConfirm,
  onClose,
}: {
  title: string;
  text: string;
  action: string;
  danger?: boolean;
  onConfirm: (password: string) => Promise<void>;
  onClose: () => void;
}) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!password) {
      setError('Enter your password.');
      return;
    }
    setBusy(true);
    try {
      await onConfirm(password);
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  };
  return (
    <Dialog title={title} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-5">
        <p className="text-soft">{text}</p>
        <PasswordField
          label="Your password"
          value={password}
          onChange={setPassword}
        />
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <button
          className={`button w-full ${danger ? 'button-danger' : ''}`}
          disabled={busy}
        >
          {action}
        </button>
      </form>
    </Dialog>
  );
}

function NewRecoveryCode() {
  const { me, call } = useChat();
  const [asking, setAsking] = useState(false);
  const [code, setCode] = useState('');
  const { confirm } = useUi();
  const closeCode = async () => {
    const yes = await confirm({
      title: 'Did you save the code?',
      text: 'The old code no longer works, and this one is not shown again.',
      action: 'Yes, I saved it',
      cancel: 'Go back',
    });
    if (yes) setCode('');
  };
  return (
    <>
      <button className="button-quiet" onClick={() => setAsking(true)}>
        Make a new code
      </button>
      {asking && (
        <ConfirmPassword
          title="Make a new recovery code?"
          text="The old code stops working."
          action="Make new code"
          onClose={() => setAsking(false)}
          onConfirm={async (password) => {
            const reply = await call<{ recoveryCode: string }>(
              '/auth/recovery-code',
              { method: 'POST', body: { password } },
            );
            setAsking(false);
            setCode(reply.recoveryCode);
          }}
        />
      )}
      {code && (
        <Dialog title="Your new recovery code" onClose={() => void closeCode()}>
          <p className="text-soft mb-4">Save it now. It is not shown again.</p>
          <RecoveryCode code={code} username={me.username} />
        </Dialog>
      )}
    </>
  );
}

interface SignedIn {
  id: string;
  device: string;
  createdAt: string;
  lastUsedAt: string;
  current: boolean;
}

function Sessions() {
  const { call } = useChat();
  const { attempt } = useUi();
  const { data, error, reload } = useLoad<SignedIn[]>('/auth/sessions');
  const end = async (path: string, done: string) => {
    await attempt(() => call(path, { method: 'DELETE' }), done);
    reload();
  };
  if (error) return <Problem text={error} onRetry={reload} />;
  if (!data) return <p className="text-soft">Loading…</p>;
  return (
    <>
      <ul className="space-y-3">
        {data.map((session) => (
          <li key={session.id} className="flex items-center gap-3">
            <Laptop
              size={22}
              className="text-soft shrink-0"
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">
                {session.device}
              </span>
              <span className="text-soft block text-sm">
                {session.current
                  ? 'This device'
                  : `Last used ${timeAgo(session.lastUsedAt).toLowerCase()}`}
                , signed in on {longDate(session.createdAt)}
              </span>
            </span>
            {!session.current && (
              <button
                className="button-quiet px-3 text-sm"
                aria-label={`Sign out ${session.device}`}
                onClick={() =>
                  void end(`/auth/sessions/${session.id}`, 'Signed out there')
                }
              >
                Sign out
              </button>
            )}
          </li>
        ))}
      </ul>
      {data.length > 1 && (
        <button
          className="button-quiet mt-4"
          onClick={() =>
            void end('/auth/sessions', 'All other devices are signed out')
          }
        >
          Sign out all other devices
        </button>
      )}
    </>
  );
}

function DeleteAccount() {
  const { call } = useChat();
  const { signOut } = useSession();
  const [asking, setAsking] = useState(false);
  return (
    <>
      <p className="text-soft mb-4">
        Your profile and picture are deleted. Your messages stay in the rooms
        and conversations without your name. Rooms you own go to their
        longest-serving admin or member.
      </p>
      <button
        className="button-quiet text-danger"
        onClick={() => setAsking(true)}
      >
        Delete my account
      </button>
      {asking && (
        <ConfirmPassword
          title="Delete your account?"
          text="This cannot be undone."
          action="Delete for good"
          danger
          onClose={() => setAsking(false)}
          onConfirm={async (password) => {
            await call('/users/me/delete', {
              method: 'POST',
              body: { password },
            });
            signOut('Your account is deleted.');
          }}
        />
      )}
    </>
  );
}
