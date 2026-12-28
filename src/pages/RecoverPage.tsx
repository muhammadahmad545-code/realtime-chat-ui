import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import FormError from '../components/FormError';
import PasswordField from '../components/PasswordField';
import TextField from '../components/TextField';
import { request } from '../lib/api';
import { pageAfter, useSession, type SignInReply } from '../lib/session';
import { useSubmit } from '../lib/useSubmit';

/** Choose a new password with the recovery code. */
export default function RecoverPage() {
  const { session, recoveryCode, signIn } = useSession();
  const { state } = useLocation() as { state: unknown };
  const [username, setUsername] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const { error, setError, busy, send } = useSubmit();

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
    await send(async () =>
      signIn(
        await request<SignInReply>('/auth/recover', {
          method: 'POST',
          body: { username: username.trim(), code: code.trim(), password },
        }),
      ),
    );
  };

  return (
    <AuthLayout title="Reset your password">
      <p className="text-soft mb-6">
        Use the recovery code you saved when you created your account. If you
        use two-step sign-in, this turns it off.
      </p>
      <form onSubmit={submit} noValidate className="space-y-5">
        <TextField
          label="Username"
          value={username}
          onChange={setUsername}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
        />
        <TextField
          label="Recovery code"
          className="font-mono uppercase placeholder:normal-case"
          value={code}
          onChange={setCode}
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={60}
        />
        <PasswordField
          label="New password"
          value={password}
          onChange={setPassword}
          isNew
        />
        <FormError text={error} />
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
