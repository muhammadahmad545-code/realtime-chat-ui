import { Copy, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useChat } from '../../lib/chat';
import { useCopy, useUi } from '../../lib/ui';
import { useLoad } from '../../lib/useLoad';
import CodeField from '../CodeField';
import Dialog from '../Dialog';
import Problem from '../Problem';
import QrCode from '../QrCode';
import ConfirmPassword from './ConfirmPassword';

interface Setup {
  secret: string;
  /** What the authenticator app reads from the QR code. */
  address: string;
}

/** Signing in with a second step: a code from an authenticator app. */
export default function TwoStep() {
  const { call } = useChat();
  const { toast } = useUi();
  const { data, error, reload } = useLoad<{ on: boolean }>('/auth/two-step');
  const [asking, setAsking] = useState(false);
  const [setup, setSetup] = useState<Setup | null>(null);
  if (error) return <Problem text={error} onRetry={reload} />;
  const on = !!data?.on;
  return (
    <>
      {on && (
        <p className="mb-3 flex items-center gap-2 font-semibold">
          <ShieldCheck size={20} aria-hidden="true" className="text-online" />
          It is on
        </p>
      )}
      <button
        className="button-quiet"
        disabled={!data}
        onClick={() => setAsking(true)}
      >
        {on ? 'Turn off' : 'Turn on'}
      </button>
      {asking && (
        <ConfirmPassword
          title={`Turn two-step sign-in ${on ? 'off' : 'on'}`}
          text={
            on
              ? 'After this, you need only your password to sign in.'
              : 'You need an authenticator app on your phone, such as Google Authenticator or Microsoft Authenticator. They are free.'
          }
          action={on ? 'Turn off' : 'Continue'}
          onClose={() => setAsking(false)}
          onConfirm={async (password) => {
            const body = { password };
            if (on) {
              await call('/auth/two-step/off', { method: 'POST', body });
              toast('Two-step sign-in is off');
              reload();
            } else {
              setSetup(
                await call<Setup>('/auth/two-step', { method: 'POST', body }),
              );
            }
            setAsking(false);
          }}
        />
      )}
      {setup && (
        <SetUp
          {...setup}
          onClose={() => setSetup(null)}
          onDone={() => {
            setSetup(null);
            toast('Two-step sign-in is on');
            reload();
          }}
        />
      )}
    </>
  );
}

function SetUp({
  secret,
  address,
  onClose,
  onDone,
}: Setup & { onClose: () => void; onDone: () => void }) {
  const { call } = useChat();
  const copy = useCopy();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!code) return setError('Enter the 6-digit code from the app.');
    setBusy(true);
    try {
      await call('/auth/two-step/confirm', { method: 'POST', body: { code } });
      onDone();
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  };
  return (
    <Dialog title="Connect your authenticator app" onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-5">
        <p className="text-soft">
          Open the app on your phone, add an account and scan this code.
        </p>
        <QrCode text={address} label="QR code for your authenticator app" />
        <details>
          <summary className="cursor-pointer font-semibold">
            Is the app on this device?
          </summary>
          <p className="mt-3 flex flex-wrap gap-2">
            <a className="button-quiet" href={address}>
              Open the app
            </a>
            <button
              type="button"
              className="button-quiet"
              onClick={() => void copy(secret, 'Key copied')}
            >
              <Copy size={17} aria-hidden="true" /> Copy the key
            </button>
          </p>
          <p className="text-soft mt-2 text-sm">
            If it does not open, choose “Enter a setup key” in the app and paste
            the key.
          </p>
        </details>
        <CodeField
          label="Enter the 6-digit code from the app"
          value={code}
          onChange={setCode}
        />
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <button className="button w-full" disabled={busy}>
          Turn on
        </button>
        <p className="text-soft text-sm">
          If you lose your phone, you can use your recovery code to get into
          your account.
        </p>
      </form>
    </Dialog>
  );
}
