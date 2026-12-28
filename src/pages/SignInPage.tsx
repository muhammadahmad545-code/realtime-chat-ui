import { Camera, CircleCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import CodeField from '../components/CodeField';
import PasswordField from '../components/PasswordField';
import { request } from '../lib/api';
import { invitedBy } from '../lib/invited';
import { preparePicture } from '../lib/picture';
import { pageAfter, useSession, type SignInReply } from '../lib/session';
import type { Picture } from '../lib/types';
import { useDebounced } from '../lib/useDebounced';

export const USERNAME = /^[A-Za-z0-9_.-]{3,20}$/;

/** Sign in, or with `isNew` create an account. */
export default function SignInPage({ isNew = false }: { isNew?: boolean }) {
  const { session, notice, recoveryCode, signIn } = useSession();
  const location = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  /** Only for accounts with a second step. Null until the server asks for it. */
  const [code, setCode] = useState<string | null>(null);
  const [picture, setPicture] = useState<Picture | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const invited = invitedBy((location.state as { from?: unknown })?.from);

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
    if (code === '') return 'Enter the 6-digit code from your app.';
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
      let body: object = {
        username: username.trim(),
        password,
        ...(code && { code }),
      };
      if (isNew && picture) {
        const form = new FormData();
        form.append('username', username.trim());
        form.append('password', password);
        form.append('avatar', picture.blob, 'avatar');
        body = form;
      }
      const reply = await request<SignInReply | { needsCode: true }>(
        isNew ? '/auth/register' : '/auth/login',
        { method: 'POST', body },
      );
      if ('needsCode' in reply) {
        setCode('');
        setBusy(false);
      } else signIn(reply);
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
      {invited && !notice && (
        <p className="bg-tint mb-6 rounded-xl px-4 py-3">
          <strong className="block">{invited}</strong>
          {isNew
            ? 'Make a free account first. You need no email address.'
            : 'Sign in first. Then the page you wanted will open.'}
        </p>
      )}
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
        {code !== null && (
          <>
            <p>
              Hello, @{username.trim()}. Open your authenticator app to finish.
            </p>
            <CodeField
              label="Code from your app"
              value={code}
              onChange={setCode}
              autoFocus
            />
          </>
        )}
        <div hidden={code !== null}>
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
            aria-describedby={isNew ? 'username-help' : undefined}
          />
          {isNew && (
            <FreeName
              username={username.trim()}
              onChoose={(idea) => {
                setUsername(idea);
                setError('');
              }}
            />
          )}
        </div>
        {code === null && (
          <PasswordField
            value={password}
            onChange={setPassword}
            isNew={isNew}
          />
        )}
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <button className="button w-full" disabled={busy}>
          {busy ? 'One moment…' : isNew ? 'Create account' : 'Sign in'}
        </button>
      </form>
      {code !== null && (
        <p className="text-soft mt-6">
          Lost your phone?{' '}
          <Link className="link" to="/recover" state={location.state}>
            Use your recovery code
          </Link>
          <button
            type="button"
            className="link mt-2 block"
            onClick={() => {
              setCode(null);
              setPassword('');
              setError('');
            }}
          >
            Sign in as someone else
          </button>
        </p>
      )}
      <p className="text-soft mt-6" hidden={code !== null}>
        {isNew ? 'Already have an account?' : 'New here?'}{' '}
        <Link
          className="link"
          to={isNew ? '/login' : '/register'}
          state={location.state}
        >
          {isNew ? 'Sign in' : 'Create an account'}
        </Link>
      </p>
      {!isNew && code === null && (
        <p className="text-soft mt-2">
          <Link className="link" to="/recover" state={location.state}>
            Forgot your password?
          </Link>
        </p>
      )}
    </AuthLayout>
  );
}

/** Says while you type whether a username is still free, with others to choose if not. */
function FreeName({
  username,
  onChoose,
}: {
  username: string;
  onChoose: (idea: string) => void;
}) {
  const settled = useDebounced(username, 350);
  const [answer, setAnswer] = useState<{
    of: string;
    free: boolean;
    ideas: string[];
  } | null>(null);
  useEffect(() => {
    if (!USERNAME.test(settled)) return;
    const abort = new AbortController();
    request<{ free: boolean; ideas: string[] }>(
      `/auth/free/${encodeURIComponent(settled)}`,
      { signal: abort.signal },
    )
      .then((reply) => setAnswer({ of: settled, ...reply }))
      // Not known now. It is checked again when the account is made.
      .catch(() => {});
    return () => abort.abort();
  }, [settled]);
  const known = answer?.of === username ? answer : null;
  return (
    <div id="username-help" role="status" className="mt-1.5 text-sm">
      {!USERNAME.test(username) ? (
        <p className="text-soft">
          This is how people find you. 3 to 20 letters, numbers, dots, dashes or
          underscores. You cannot change it later.
        </p>
      ) : !known ? (
        <p className="text-soft">Checking if @{username} is free…</p>
      ) : known.free ? (
        <p className="flex items-center gap-1.5 font-semibold">
          <CircleCheck size={16} aria-hidden="true" className="text-online" />@
          {username} is free
        </p>
      ) : (
        <>
          <p className="text-danger font-semibold">
            @{username} is already taken.
          </p>
          {known.ideas.length > 0 && (
            <p className="mt-1.5 flex flex-wrap items-center gap-1.5">
              Still free:
              {known.ideas.map((idea) => (
                <button
                  key={idea}
                  type="button"
                  className="bg-field hover:bg-tint min-h-9 rounded-full px-3 font-semibold"
                  onClick={() => onChoose(idea)}
                >
                  {idea}
                </button>
              ))}
            </p>
          )}
        </>
      )}
    </div>
  );
}
