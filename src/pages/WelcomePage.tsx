import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import Brand from '../components/Brand';
import RecoveryCode from '../components/RecoveryCode';
import { useSession } from '../lib/session';

/** Shown once after signing up or recovering: the only time the code can be seen. */
export default function WelcomePage() {
  const { session, recoveryCode, codeSaved } = useSession();
  const navigate = useNavigate();
  const { state } = useLocation() as {
    state: { from?: string; back?: boolean } | null;
  };
  const next = state?.from ?? '/discover';
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    document.title = 'Your recovery code · Realtime Chat';
  }, []);
  // Closing or reloading the page now would lose the code for good.
  useEffect(() => {
    if (!recoveryCode) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [recoveryCode]);
  if (!session) return <Navigate to="/login" replace />;
  if (!recoveryCode) return <Navigate to={next} replace />;

  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="w-full max-w-md">
        <Brand className="mb-10" />
        <h1 className="text-4xl font-bold wrap-anywhere">
          {state?.back
            ? `Welcome back, ${session.user.name}`
            : `Welcome, ${session.user.name}`}
        </h1>
        <p className="text-soft mt-3 mb-6">
          {state?.back
            ? 'Your new password is set and all other devices are signed out. Your old code no longer works, so here is a new one.'
            : 'Keep this recovery code somewhere safe. We never ask for your email address, so this code is the only way to get into your account if you forget your password.'}
        </p>
        <RecoveryCode code={recoveryCode} username={session.user.username} />
        <p className="text-soft mt-4 text-sm">
          You only see it now. If it gets lost while you are signed in, you can
          make a new one in Settings, under Account.
        </p>
        <label className="mt-4 flex cursor-pointer items-center gap-3 py-2">
          <input
            type="checkbox"
            className="accent-brand size-5"
            checked={saved}
            onChange={(event) => setSaved(event.target.checked)}
          />
          I have saved the code
        </label>
        <button
          className="button mt-3 w-full"
          disabled={!saved}
          onClick={() => {
            navigate(next, { replace: true });
            codeSaved();
          }}
        >
          Continue
        </button>
      </div>
    </main>
  );
}
