import { Camera } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import ChatPicture from '../components/ChatPicture';
import { request } from '../lib/api';
import { preparePicture } from '../lib/picture';
import { useSession } from '../lib/session';
import type { Picture, User } from '../lib/types';

/** Sign in, or with `isNew` create an account. */
export default function SignInPage({ isNew = false }: { isNew?: boolean }) {
  const { session, notice, signIn } = useSession();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [picture, setPicture] = useState<Picture | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = isNew
      ? 'Create an account · Realtime Chat'
      : 'Sign in · Realtime Chat';
  }, [isNew]);

  if (session) return <Navigate to={from} replace />;

  const check = () => {
    if (!username.trim() || !password)
      return 'Enter your username and password.';
    if (!isNew) return '';
    if (!/^[A-Za-z0-9_.-]{3,20}$/.test(username.trim())) {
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
      const reply = await request<{ access_token: string; user: User }>(
        isNew ? '/auth/register' : '/auth/login',
        { method: 'POST', body },
      );
      signIn({ token: reply.access_token, user: reply.user });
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
    <main className="flex min-h-dvh flex-col md:flex-row">
      <div className="bg-tint flex shrink-0 flex-col items-center justify-center overflow-hidden px-6 pt-6 md:w-[52%] md:p-10">
        <ChatPicture className="h-40 md:h-auto md:w-full md:max-w-xl" />
        <p className="mt-6 hidden max-w-md text-center text-3xl leading-tight font-extrabold text-balance md:block">
          Open a room and talk. Everyone in it hears you right away.
        </p>
      </div>

      <div className="flex flex-1 items-center justify-center p-6">
        <form onSubmit={submit} noValidate className="w-full max-w-sm">
          <p className="mb-6 flex items-center gap-2.5 text-lg font-extrabold">
            <img src="/icon.svg" alt="" className="size-8" />
            Realtime Chat
          </p>
          <h1 className="mb-5 text-3xl font-extrabold">
            {isNew ? 'Create an account' : 'Sign in'}
          </h1>
          {notice && !error && (
            <p
              role="status"
              className="bg-accent text-on-accent mb-4 rounded-xl px-4 py-2.5"
            >
              {notice}
            </p>
          )}

          {isNew && (
            <label className="focus-within:outline-brand mb-4 flex w-fit cursor-pointer items-center gap-4 rounded-xl focus-within:outline-2 focus-within:outline-offset-4">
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
                <span className="font-semibold underline">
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

          <label className="mb-1.5 block font-semibold" htmlFor="username">
            Username
          </label>
          <input
            id="username"
            className="field mb-4"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
          />

          <label className="mb-1.5 block font-semibold" htmlFor="password">
            Password
          </label>
          <div className="relative mb-2">
            <input
              id="password"
              className="field pr-18"
              type={show ? 'text' : 'password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={isNew ? 'new-password' : 'current-password'}
              maxLength={72}
              aria-describedby={isNew ? 'password-help' : undefined}
            />
            <button
              type="button"
              className="text-soft absolute inset-y-0 right-0 px-4 text-sm font-semibold"
              onClick={() => setShow(!show)}
              aria-label={show ? 'Hide password' : 'Show password'}
            >
              {show ? 'Hide' : 'Show'}
            </button>
          </div>
          {isNew && (
            <p id="password-help" className="text-soft text-sm">
              At least 8 characters. It cannot be reset, so keep it safe.
            </p>
          )}

          {error && (
            <p role="alert" className="text-danger mt-3">
              {error}
            </p>
          )}
          <button className="button mt-5 w-full" disabled={busy}>
            {busy ? 'One moment…' : isNew ? 'Create account' : 'Sign in'}
          </button>
          <p className="text-soft mt-5">
            {isNew ? 'Already have an account?' : 'New here?'}{' '}
            <Link
              className="text-brand font-semibold underline underline-offset-2"
              to={isNew ? '/login' : '/register'}
              state={location.state}
            >
              {isNew ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
        </form>
      </div>
    </main>
  );
}
