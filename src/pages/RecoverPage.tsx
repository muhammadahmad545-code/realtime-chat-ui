import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import PasswordField from '../components/PasswordField';
import { request } from '../lib/api';
import { pageAfter, useSession, type SignInReply } from '../lib/session';

/** Choose a new password with the recovery code. */
export default function RecoverPage() {
  const { session, recoveryCode, signIn } = useSession();
  const { state } = useLocation() as { state: unknown };
  const [username, setUsername] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = 'Reset your password · Realtime Chat';
  }, []);
  if (session) {
    const from = pageAfter(state, session.user.username, '/')!;
    return (
      <Navigate
        to={recoveryCode ? '/welcome' : from}
        replace
        state={{ from, back: true }}
      />
    );
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!username.trim() || !code.trim() || password.length < 8) {
      setError(
        'Enter your username, the recovery code and a new password of at least 8 characters.',
      );
      return;
    }
    setBusy(true);
    setError('');
    try {
      signIn(
        await request<SignInReply>('/auth/recover', {
          method: 'POST',
          body: { username: username.trim(), code: code.trim(), password },
        }),
      );
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Reset your password">
      <p className="text-soft mb-6">
        Use the recovery code you saved when you created your account. If you
        use two-step sign-in, this turns it off.
      </p>
      <form onSubmit={submit} noValidate className="space-y-5">
        <div>
          <label className="label" htmlFor="username">
            Username
          </label>
          <input
            id="username"
            className="field"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
          />
        </div>
        <div>
          <label className="label" htmlFor="code">
            Recovery code
          </label>
          <input
            id="code"
            className="field font-mono uppercase placeholder:normal-case"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={60}
          />
        </div>
        <PasswordField
          label="New password"
          value={password}
          onChange={setPassword}
          isNew
        />
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <button className="button w-full" disabled={busy}>
          {busy ? 'One moment…' : 'Set new password'}
        </button>
      </form>
      <p className="mt-6">
        <Link className="link" to="/login" state={state}>
          Back to sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
