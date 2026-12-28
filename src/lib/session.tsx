import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { request } from './api';
import { keepPhotoOnlyFor, removePhoto } from './choices';
import { forgetKept } from './kept';
import { stopPush } from './push';
import { store } from './store';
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
/** Where to go after signing in. */
export interface ComeFrom {
  from?: string;
  /** Only for this person: someone else starts at the beginning. */
  of?: string;
}

interface SessionContext {
  session: Session | null;
  /** Who was signed in on this page before. */
  lastUser: string;
  /** Why the person is looking at the sign-in page, if there is a reason. */
  notice: string;
  /** A new recovery code that has not been saved yet. Never stored on the device. */
  recoveryCode: string;
  signIn: (reply: SignInReply) => void;
  /** Signs out here, and makes the token stop working on the server. */
  signOut: (notice?: string) => void;
  /** The server does not accept this token any more. Ignored if it is not in use. */
  sessionEnded: (token: string) => void;
  /** New details of the person who has this token. */
  setUser: (user: Profile, token: string) => void;
  codeSaved: () => void;
}

const Context = createContext<SessionContext | null>(null);

function load(): Session | null {
  try {
    const saved = JSON.parse(store.get(KEY) ?? 'null') as Session;
    return saved?.token && saved.user?.name ? saved : null;
  } catch {
    return null;
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(load);
  const [lastUser, setLastUser] = useState(session?.user.username ?? '');
  const [notice, setNotice] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  /** The same as the state, but known at once. */
  const current = useRef(session);

  const change = useCallback((next: Session | null) => {
    // A code belongs to the sign-in it came with.
    if (next?.token !== current.current?.token) setRecoveryCode('');
    current.current = next;
    setSession(next);
    if (next) setLastUser(next.user.username);
  }, []);

  // Signing in or out in one tab does the same in the others.
  useEffect(() => {
    const update = (event: StorageEvent) => {
      if (event.key === KEY || event.key === null) change(load());
    };
    window.addEventListener('storage', update);
    return () => window.removeEventListener('storage', update);
  }, [change]);

  const signIn = useCallback(
    (reply: SignInReply) => {
      const next = { token: reply.access_token, user: reply.user };
      store.set(KEY, JSON.stringify(next));
      keepPhotoOnlyFor(reply.user.username);
      change(next);
      setRecoveryCode(reply.recoveryCode ?? '');
      setNotice('');
    },
    [change],
  );

  const signOut = useCallback(
    (notice = '') => {
      const token = current.current?.token;
      if (token) {
        // Also when the page is closed right after. Without a connection the token simply
        // runs out later.
        request('/auth/logout', {
          method: 'POST',
          token,
          keepalive: true,
        }).catch(() => {});
      }
      store.remove(KEY);
      void stopPush();
      forgetKept();
      removePhoto();
      change(null);
      setNotice(notice);
    },
    [change],
  );

  const sessionEnded = useCallback(
    (token: string) => {
      // A late answer to someone who has signed in again since.
      if (current.current?.token !== token) return;
      if (load()?.token === token) {
        store.remove(KEY);
        void stopPush();
      }
      change(null);
      setNotice('Your sign-in has ended. Please sign in again.');
    },
    [change],
  );

  const setUser = useCallback(
    (user: Profile, token: string) => {
      if (current.current?.token !== token) return;
      const next = { token, user };
      // Another tab may have signed out or in as someone else a moment ago.
      if (load()?.token === token) store.set(KEY, JSON.stringify(next));
      change(next);
    },
    [change],
  );

  const codeSaved = useCallback(() => setRecoveryCode(''), []);

  const value = useMemo(
    () => ({
      session,
      lastUser,
      notice,
      recoveryCode,
      signIn,
      signOut,
      sessionEnded,
      setUser,
      codeSaved,
    }),
    [
      session,
      lastUser,
      notice,
      recoveryCode,
      signIn,
      signOut,
      sessionEnded,
      setUser,
      codeSaved,
    ],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useSession() {
  const context = useContext(Context);
  if (!context) throw new Error('SessionProvider is missing');
  return context;
}

/** The page someone wanted before signing in, or `otherwise`. */
export const pageAfter = (
  state: unknown,
  username: string,
  otherwise?: string,
) => {
  const { from, of } = (state ?? {}) as ComeFrom;
  return !of || of === username ? (from ?? otherwise) : otherwise;
};
