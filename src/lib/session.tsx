import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { request } from './api';
import type { Profile } from './types';

const KEY = 'realtime-chat.session';

export interface Session {
  token: string;
  user: Profile;
}
/** What the server answers after signing in, up or back in with a recovery code. */
export interface SignInReply {
  access_token: string;
  user: Profile;
  recoveryCode?: string;
}

interface SessionContext {
  session: Session | null;
  /** Why the person is looking at the sign-in page, if there is a reason. */
  notice: string;
  /** A new recovery code that has not been saved yet. Never stored on the device. */
  recoveryCode: string;
  signIn: (reply: SignInReply) => void;
  /** Forgets the sign-in here. With `tellServer` the token also stops working. */
  signOut: (options?: { notice?: string; tellServer?: boolean }) => void;
  setUser: (user: Profile) => void;
  codeSaved: () => void;
}

const Context = createContext<SessionContext | null>(null);

function load(): Session | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Session;
    return saved?.token && saved.user?.name ? saved : null;
  } catch {
    return null;
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(load);
  const [notice, setNotice] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');

  // Signing in or out in one tab does the same in the others.
  useEffect(() => {
    const update = (event: StorageEvent) => {
      if (event.key === KEY || event.key === null) setSession(load());
    };
    window.addEventListener('storage', update);
    return () => window.removeEventListener('storage', update);
  }, []);

  const signIn = useCallback((reply: SignInReply) => {
    const next = { token: reply.access_token, user: reply.user };
    localStorage.setItem(KEY, JSON.stringify(next));
    setSession(next);
    setRecoveryCode(reply.recoveryCode ?? '');
    setNotice('');
  }, []);

  const signOut: SessionContext['signOut'] = useCallback((options = {}) => {
    const token = load()?.token;
    if (options.tellServer && token) {
      // Without a connection the token simply runs out later.
      request('/auth/logout', { method: 'POST', token }).catch(() => {});
    }
    localStorage.removeItem(KEY);
    setSession(null);
    setRecoveryCode('');
    setNotice(options.notice ?? '');
  }, []);

  const setUser = useCallback((user: Profile) => {
    setSession((current) => {
      if (!current) return null;
      const next = { ...current, user };
      // Another tab may have signed out or in as someone else a moment ago.
      if (load()?.token === current.token) {
        localStorage.setItem(KEY, JSON.stringify(next));
      }
      return next;
    });
  }, []);

  const codeSaved = useCallback(() => setRecoveryCode(''), []);

  const value = useMemo(
    () => ({
      session,
      notice,
      recoveryCode,
      signIn,
      signOut,
      setUser,
      codeSaved,
    }),
    [session, notice, recoveryCode, signIn, signOut, setUser, codeSaved],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useSession() {
  const context = useContext(Context);
  if (!context) throw new Error('SessionProvider is missing');
  return context;
}
