import { X } from 'lucide-react';
import {
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from 'react';

const FULL =
  'm-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-[rgb(3_18_20)] p-0 text-white';
const LOOKS = {
  box: 'dialog',
  menu: 'menu',
  call: 'call-card',
  full: FULL,
  stage: FULL,
};

/** The browser's own dialog: it keeps focus inside and closes with Escape. */
export default function Dialog({
  title,
  onClose,
  children,
  look = 'box',
  style,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /**
   * `full` is the whole screen, for looking at a picture; `stage` is the same with its own
   * buttons. `menu` is a list of actions, `call` a small card for an incoming call.
   */
  look?: keyof typeof LOOKS;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  /** Selecting text and letting go outside the dialog is not a click outside. */
  const pressedOutside = useRef(false);
  // Closed before it leaves the page, or the browser does not give focus back.
  useLayoutEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      style={style}
      // The emoji search keeps this key to itself otherwise.
      onKeyDownCapture={(event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
      // The back button of a phone.
      onCancel={(event) => {
        // Also fired by a file field inside the dialog.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onClose();
      }}
      // The dialog itself is the dark area around the content.
      onPointerDown={(event) => {
        pressedOutside.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        event.stopPropagation();
        if (event.target !== event.currentTarget) return;
        if (pressedOutside.current) onClose();
        pressedOutside.current = false;
      }}
      className={LOOKS[look]}
    >
      {look === 'box' ? (
        <div className="p-5 sm:p-6">
          <div className="mb-4 flex items-start justify-between gap-3">
            <h2 className="pt-1.5 text-2xl leading-tight font-bold">{title}</h2>
            <button
              className="icon-button -mr-2"
              onClick={onClose}
              aria-label="Close"
            >
              <X size={20} />
            </button>
          </div>
          {children}
        </div>
      ) : (
        <>
          {children}
          {look === 'full' && (
            <button
              className="fixed top-[max(0.75rem,env(safe-area-inset-top))] right-3 grid size-11 place-items-center rounded-full bg-black/70 text-white"
              onClick={onClose}
              aria-label="Close"
            >
              <X size={22} />
            </button>
          )}
        </>
      )}
    </dialog>
  );
}
