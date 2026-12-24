import { Camera } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import PasswordField from '../components/PasswordField';
import { request } from '../lib/api';
import { preparePicture } from '../lib/picture';
import { pageAfter, useSession, type SignInReply } from '../lib/session';
import type { Picture } from '../lib/types';

export const USERNAME = /^[A-Za-z0-9_.-]{3,20}$/;

/** Sign in, or with `isNew` create an account. */
export default function SignInPage({ isNew = false }: { isNew?: boolean }) {
  const { session, notice, recoveryCode, signIn } = useSession();
  const location = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [picture, setPicture] = useState<Picture | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = `${isNew ? 'Create an account' : 'Sign in'} · Realtime Chat`;
  }, [isNew]);

  if (session) {
    const from = pageAfter(location.state, session.user.username);
    return recoveryCode ? (
      <Navigate to="/welcome" replace state={{ from }} />
    ) : (
      <Navigate to={from ?? '/'} replace />
    );
  }

  const check = () => {
    if (!username.trim() || !password)
      return 'Enter your username and password.';
    if (!isNew) return '';
    if (!USERNAME.test(username.trim())) {
      return 'Username must be 3 to 20 characters: letters, numbers, dots, dashes or underscores.';
    }
    if (password.length < 8) return 'Password must have at least 8 characters.';
    return '';
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problem = check();
    setError(problem);
    if (problem) return;

    setBusy(true);
    try {
      let body: object = { username: username.trim(), password };
      if (isNew && picture) {
        const form = new FormData();
        form.append('username', username.trim());
        form.append('password', password);
        form.append('avatar', picture.blob, 'avatar');
        body = form;
      }
      signIn(
        await request<SignInReply>(isNew ? '/auth/register' : '/auth/login', {
          method: 'POST',
          body,
        }),
      );
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  };

  const choose = async (file: File) => {
    try {
      setPicture(await preparePicture(file, { square: 256 }));
      setError('');
    } catch (problem) {
      setError((problem as Error).message);
    }
  };

  return (
    <AuthLayout title={isNew ? 'Create an account' : 'Sign in'}>
      <form onSubmit={submit} noValidate className="space-y-5">
        {notice && !error && (
          <p
            role="status"
            className="bg-accent text-on-accent rounded-xl px-4 py-2.5"
          >
            {notice}
          </p>
        )}
        {isNew && (
          <label className="focus-within:outline-brand relative flex w-fit cursor-pointer items-center gap-4 rounded-xl focus-within:outline-2 focus-within:outline-offset-4">
            {picture ? (
              <img
                src={picture.preview}
                alt="Your picture"
                className="size-16 rounded-full object-cover"
              />
            ) : (
              <span className="bg-field text-soft grid size-16 place-items-center rounded-full">
                <Camera size={24} />
              </span>
            )}
            <span>
              <span className="font-semibold underline underline-offset-3">
                {picture ? 'Change picture' : 'Add a picture'}
              </span>
              <span className="text-soft block text-sm">Optional</span>
            </span>
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void choose(file);
              }}
            />
          </label>
        )}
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
        <PasswordField value={password} onChange={setPassword} isNew={isNew} />
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <button className="button w-full" disabled={busy}>
          {busy ? 'One moment…' : isNew ? 'Create account' : 'Sign in'}
        </button>
      </form>
      <p className="text-soft mt-6">
        {isNew ? 'Already have an account?' : 'New here?'}{' '}
        <Link
          className="link"
          to={isNew ? '/login' : '/register'}
          state={location.state}
        >
          {isNew ? 'Sign in' : 'Create an account'}
        </Link>
      </p>
      {!isNew && (
        <p className="text-soft mt-2">
          <Link className="link" to="/recover" state={location.state}>
            Forgot your password?
          </Link>
        </p>
      )}
    </AuthLayout>
  );
}
