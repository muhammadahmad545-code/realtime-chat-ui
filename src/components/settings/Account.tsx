import { Laptop } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { useChat } from '../../lib/chat';
import { longDate, timeAgo } from '../../lib/dates';
import { useSession } from '../../lib/session';
import { useUi } from '../../lib/ui';
import { useLoad } from '../../lib/useLoad';
import Dialog from '../Dialog';
import PasswordField from '../PasswordField';
import Problem from '../Problem';
import RecoveryCode from '../RecoveryCode';
import { LoadingRows } from '../States';

/** Everything about getting into your account, and out of it. */
export default function Account() {
  return (
    <div className="divide-line divide-y">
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
      <Section title="Delete account">
        <DeleteAccount />
      </Section>
    </div>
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
  if (!data) return <LoadingRows />;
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
        Your profile and picture are deleted. Your messages stay in the groups
        and conversations without your name. Groups you own go to their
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
