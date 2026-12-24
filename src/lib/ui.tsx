import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import Dialog from '../components/Dialog';

interface Question {
  title: string;
  text: string;
  action: string;
  /** The button that changes nothing. */
  cancel?: string;
  danger?: boolean;
}
interface UiContext {
  /** Shows a short message at the bottom for a few seconds. */
  toast: (text: string, isError?: boolean) => void;
  /** Asks before something that cannot be undone. */
  confirm: (question: Question) => Promise<boolean>;
  /** Runs an action and shows the reason if it fails. True when it worked. */
  attempt: (action: () => Promise<unknown>, done?: string) => Promise<boolean>;
}
const Context = createContext<UiContext | null>(null);
const TOAST_MS = 4500;

export function UiProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState({ text: '', isError: false });
  const [question, setQuestion] = useState<
    (Question & { answer: (yes: boolean) => void }) | null
  >(null);
  const timer = useRef(0);

  const toast = useCallback((text: string, isError = false) => {
    clearTimeout(timer.current);
    setMessage({ text, isError });
    timer.current = window.setTimeout(
      () => setMessage({ text: '', isError: false }),
      TOAST_MS,
    );
  }, []);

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
    async (action, done) => {
      try {
        await action();
        if (done) toast(done);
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
      <Toast
        {...message}
        onClose={() => setMessage({ text: '', isError: false })}
      />
    </Context.Provider>
  );
}

/** A popover, because an open dialog covers everything else on the page. */
function Toast({
  text,
  isError,
  onClose,
}: {
  text: string;
  isError: boolean;
  onClose: () => void;
}) {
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
          {text}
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
