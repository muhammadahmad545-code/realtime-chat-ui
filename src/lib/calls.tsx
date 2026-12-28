import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { CallEngine, type CallView } from './callEngine';
import { useChat } from './chat';
import { showNotification } from './desktop-notifications';
import { isPaused } from './quiet';
import { clearNotifications, pushWorks, tagOf } from './push';
import { startRinging } from './sound';
import { useUi } from './ui';

interface CallsContext {
  /** The call that is going on, or null. */
  call: CallView | null;
  engine: CallEngine;
  /** The big window is open. */
  open: boolean;
  setOpen: (open: boolean) => void;
  /** An incoming call only shows above the page and does not ring. */
  hushed: boolean;
  hush: () => void;
}
const Context = createContext<CallsContext | null>(null);

/** The one call that you can be in, on whatever page you are. */
export function CallProvider({ children }: { children: ReactNode }) {
  const { socket, pausedUntil, quietHours } = useChat();
  const { toast } = useUi();
  const navigate = useNavigate();
  const [engine] = useState(
    () => new CallEngine(socket, (text) => toast(text, true)),
  );
  const call = useSyncExternalStore(engine.subscribe, engine.current);
  /** For which call the window was made small, or the ringing stopped. */
  const [small, setSmall] = useState<CallView['theirs'] | null>(null);
  const [quiet, setQuiet] = useState('');

  useEffect(() => engine.listen(), [engine]);

  const phase = call?.phase;
  const incoming = phase === 'incoming' ? call : null;
  const hushed = !!incoming && quiet === incoming.id;
  const calling = phase === 'calling' && !!call?.id;
  useEffect(() => {
    if (calling) return startRinging('outgoing');
  }, [calling]);

  const id = incoming?.id;
  const room = incoming?.room;
  const title =
    incoming && `Incoming ${incoming.video ? 'video' : 'voice'} call`;
  const name = incoming?.person.name;
  useEffect(() => {
    if (!id || !room) return;
    // While the page is hidden, the browser shows it already.
    const told = document.hidden && pushWorks();
    if (!isPaused(pausedUntil, quietHours) && !told && !document.hasFocus()) {
      const go = (url: string) => void navigate(url);
      showNotification(name!, title!, tagOf(room), `/chat/${room}`, go, true);
    }
    return () => void clearNotifications(room);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each call
  }, [id]);
  const rings = !!id && !hushed;
  useEffect(() => {
    if (!rings || isPaused(pausedUntil, quietHours)) return;
    return startRinging('incoming');
    // Pausing stops the ringing as well.
  }, [rings, pausedUntil, quietHours]);

  // Closing the page ends the call, so the browser asks first.
  const busy = !!call && phase !== 'incoming' && phase !== 'over';
  useEffect(() => {
    if (!busy) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [busy]);

  const value = useMemo(
    () => ({
      call,
      engine,
      open: !!call && call.phase !== 'incoming' && small !== call.theirs,
      setOpen: (open: boolean) => setSmall(open ? null : call && call.theirs),
      hushed,
      hush: () => setQuiet(call?.id ?? ''),
    }),
    [call, engine, small, hushed],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useCalls() {
  const context = useContext(Context);
  if (!context) throw new Error('CallProvider is missing');
  return context;
}
