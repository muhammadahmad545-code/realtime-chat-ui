import type { LucideIcon } from 'lucide-react';
import { createContext, useContext, type ReactNode } from 'react';
import { placeNextTo } from '../lib/placeNextTo';
import Dialog from './Dialog';

const Close = createContext(() => {});

/** A list of actions next to the button that opened it; on a phone at the bottom. */
export default function Menu({
  title,
  at,
  shift,
  onClose,
  children,
}: {
  title: string;
  /** Where the button is. */
  at: DOMRect;
  /** How far the menu starts to the left of the button. */
  shift?: number;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog
      look="menu"
      title={title}
      style={placeNextTo(at, shift)}
      onClose={onClose}
    >
      <Close value={onClose}>{children}</Close>
    </Dialog>
  );
}

/** Closes the menu first, because the action may open something itself. */
export function MenuItem({
  Icon,
  children,
  danger,
  onClick,
}: {
  Icon: LucideIcon;
  children: ReactNode;
  /** Takes something away. */
  danger?: boolean;
  onClick: () => unknown;
}) {
  const close = useContext(Close);
  return (
    <button
      // Some menus stand inside a form.
      type="button"
      className={`button-plain group/item w-full md:min-h-10 ${danger ? 'text-danger' : ''}`}
      onClick={() => {
        close();
        onClick();
      }}
    >
      <Icon
        size={18}
        aria-hidden="true"
        className={
          danger
            ? ''
            : 'text-soft group-hover/item:text-brand transition-colors'
        }
      />
      {children}
    </button>
  );
}

export const MenuLine = () => <hr className="border-line mx-2 my-1.5" />;
