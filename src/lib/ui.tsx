import { CircleAlert, CircleCheck } from 'lucide-react';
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
import Dialog from '../components/Dialog';
import { CTRL } from './keys';
import { useSession } from './session';

interface Question {
  title: string;
  text: string;
  action: string;
  /** The button that changes nothing. */
  cancel?: string;
  danger?: boolean;
}
/** A button on a short message, mostly to take something back. */
interface ToastAction {
  text: string;
  act: () => unknown;
  /** Then the usual keys do it as well. */
  isUndo?: boolean;
}
interface UiContext {
  /** Shows a short message at the bottom for a few seconds. */
  toast: (text: string, isError?: boolean, action?: ToastAction) => void;
  /** Asks before something that cannot be undone. */
  confirm: (question: Question) => Promise<boolean>;
  /** Runs an action and shows the reason if it fails. True when it worked. */
  attempt: (
    action: () => Promise<unknown>,
    done?: string,
    /** Takes it back. The message then has a button for it. */
    undo?: () => unknown,
  ) => Promise<boolean>;
}
const Context = createContext<UiContext | null>(null);
const TOAST_MS = 4500;
/** Long enough to read it and reach the button. */
const ACTION_MS = 8000;
const TICK_MS = 250;
interface Shown {
  text: string;
  isError: boolean;
  action?: ToastAction;
  /** Who can press the button: nobody else sees it after signing out. */
  token?: string;
}
const NOTHING: Shown = { text: '', isError: false };

export function UiProvider({ children }: { children: ReactNode }) {
  const token = useSession().session?.token;
  const [message, setMessage] = useState(NOTHING);
  const [question, setQuestion] = useState<
    (Question & { answer: (yes: boolean) => void }) | null
  >(null);
  const timer = useRef(0);

  const toast = useCallback(
    (text: string, isError = false, action?: ToastAction) => {
      clearTimeout(timer.current);
      setMessage({ text, isError, action, token });
      // One with a button closes itself, as it waits for whoever is on the way to it.
      if (action) return;
      timer.current = window.setTimeout(() => setMessage(NOTHING), TOAST_MS);
    },
    [token],
  );

  const clear = useCallback(() => setMessage(NOTHING), []);

  const confirm = useCallback(
    (next: Question) =>
      new Promise<boolean>((resolve) =>
        setQuestion({
          ...next,
          answer: (yes) => {
            setQuestion(null);
            resolve(yes);
          },
        }),
      ),
    [],
  );

  const attempt: UiContext['attempt'] = useCallback(
    async (action, done, undo) => {
      try {
        await action();
        if (done)
          toast(done, false, undo && { text: 'Undo', act: undo, isUndo: true });
        return true;
      } catch (error) {
        toast((error as Error).message, true);
        return false;
      }
    },
    [toast],
  );

  const value = useMemo(
    () => ({ toast, confirm, attempt }),
    [toast, confirm, attempt],
  );
  return (
    <Context.Provider value={value}>
      {children}
      {question && (
        <Dialog title={question.title} onClose={() => question.answer(false)}>
          <p className="text-soft">{question.text}</p>
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <button
              className="button-plain"
              onClick={() => question.answer(false)}
            >
              {question.cancel ?? 'Cancel'}
            </button>
            <button
              className={question.danger ? 'button button-danger' : 'button'}
              onClick={() => question.answer(true)}
            >
              {question.action}
            </button>
          </div>
        </Dialog>
      )}
      {message.action && message.token === token && (
        <ActionKeys key={message.text} {...message.action} onClose={clear} />
      )}
      <Toast
        {...(message.action && message.token !== token ? NOTHING : message)}
        onClose={clear}
      />
    </Context.Provider>
  );
}

/** The time a message with a button stays, and the key that presses the button. */
function ActionKeys({
  act,
  isUndo,
  onClose,
}: Omit<ToastAction, 'text'> & {
  onClose: () => void;
}) {
  useEffect(() => {
    let left = ACTION_MS;
    const tick = window.setInterval(() => {
      if (document.querySelector('.toast:is(:hover, :focus-within)')) return;
      left -= TICK_MS;
      if (left <= 0) onClose();
    }, TICK_MS);
    const press = (event: KeyboardEvent) => {
      const undo =
        isUndo &&
        (event.ctrlKey || event.metaKey) &&
        !event.shiftKey &&
        event.key.toLowerCase() === 'z';
      // In a text field it takes back what was typed.
      const field = (event.target as Element).closest?.(
        'input, textarea, [contenteditable]',
      );
      if (!undo || (field && 'value' in field && field.value)) return;
      event.preventDefault();
      onClose();
      act();
    };
    document.addEventListener('keydown', press);
    return () => {
      clearInterval(tick);
      document.removeEventListener('keydown', press);
    };
  }, [act, isUndo, onClose]);
  return null;
}

/** A popover, because an open dialog covers everything else on the page. */
function Toast({
  text,
  isError,
  action,
  onClose,
}: Shown & { onClose: () => void }) {
  const show = useCallback(
    (element: HTMLDivElement | null) => {
      if (element && text) {
        // Older browsers show it as a normal element, behind an open dialog.
        element.hidePopover?.();
        element.showPopover?.();
      }
    },
    [text],
  );
  return (
    <div role={isError ? 'alert' : 'status'}>
      {text && (
        <div
          ref={show}
          popover="manual"
          // It can be in the way, so a click takes it away early.
          onClick={(event) => {
            event.stopPropagation();
            onClose();
          }}
          className={`toast ${isError ? 'bg-danger text-on-danger' : 'bg-ink text-ground'}`}
        >
          {isError ? (
            <CircleAlert size={19} aria-hidden="true" className="shrink-0" />
          ) : (
            <CircleCheck size={19} aria-hidden="true" className="shrink-0" />
          )}
          <span className="min-w-0 flex-1">{text}</span>
          {action && (
            <button
              className="-my-2 -mr-2 min-h-10 shrink-0 rounded-lg px-3 font-bold underline underline-offset-3 hover:bg-current/15"
              data-tip={action.isUndo ? `${CTRL} Z` : undefined}
              onClick={action.act}
            >
              {action.text}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function useUi() {
  const context = useContext(Context);
  if (!context) throw new Error('UiProvider is missing');
  return context;
}

/** Copies text, and says so. */
export function useCopy() {
  const { toast } = useUi();
  return useCallback(
    async (text: string, done = 'Copied') => {
      try {
        await navigator.clipboard.writeText(text);
        toast(done);
      } catch {
        toast('Your browser did not allow copying', true);
      }
    },
    [toast],
  );
}

/** Closes a dialog, but asks first if something was typed in it. */
export function useSafeClose(typed: boolean, onClose: () => void) {
  const { confirm } = useUi();
  return async () => {
    const yes =
      !typed ||
      (await confirm({
        title: 'Close without finishing?',
        text: 'What you typed here is not kept.',
        action: 'Close anyway',
        cancel: 'Keep writing',
        danger: true,
      }));
    if (yes) onClose();
  };
}
