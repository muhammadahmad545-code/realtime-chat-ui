import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { User } from './types';

const KEY = 'realtime-chat.session';

export interface Session {
  token: string;
  user: User;
}

interface SessionContext {
  session: Session | null;
  /** Why the person is looking at the sign-in page, if there is a reason. */
  notice: string;
  signIn: (session: Session) => void;
  signOut: (notice?: string) => void;
  setUser: (user: User) => void;
}

const Context = createContext<SessionContext | null>(null);

function load(): Session | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Session;
    return saved?.token && saved.user?.username ? saved : null;
  } catch {
    return null;
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(load);
  const [notice, setNotice] = useState('');

  // Signing in or out in one tab does the same in the others.
  useEffect(() => {
    const update = (event: StorageEvent) => {
      if (event.key === KEY || event.key === null) setSession(load());
    };
    window.addEventListener('storage', update);
    return () => window.removeEventListener('storage', update);
  }, []);

  const signIn = useCallback((next: Session) => {
    localStorage.setItem(KEY, JSON.stringify(next));
    setSession(next);
    setNotice('');
  }, []);

  const signOut = useCallback((reason = '') => {
    localStorage.removeItem(KEY);
    setSession(null);
    setNotice(reason);
  }, []);

  const setUser = useCallback((user: User) => {
    setSession((current) => {
      if (!current) return null;
      const next = { ...current, user };
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ session, notice, signIn, signOut, setUser }),
    [session, notice, signIn, signOut, setUser],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useSession() {
  const context = useContext(Context);
  if (!context) throw new Error('SessionProvider is missing');
  return context;
}
