import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';

/** The browser's own dialog: it keeps focus inside and closes with Escape. */
export default function Dialog({
  title,
  onClose,
  children,
  bare,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Only the content, for looking at a picture. */
  bare?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // A click on the dialog itself is a click on the dark area around the content.
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className={
        bare
          ? 'max-h-dvh max-w-[100vw] bg-transparent p-4'
          : 'bg-raised w-[min(24rem,calc(100vw-2rem))] rounded-2xl p-0'
      }
    >
      {bare ? (
        <>
          {children}
          <button
            className="fixed top-3 right-3 grid size-11 place-items-center rounded-full bg-black/70 text-white"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={22} />
          </button>
        </>
      ) : (
        <div className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold">{title}</h2>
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
      )}
    </dialog>
  );
}
