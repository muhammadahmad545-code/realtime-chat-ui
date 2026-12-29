import { ChevronRight, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

/** Above your chats: something that waits for you. A number in the menu is easy to miss. */
export default function NewsLink({
  Icon,
  to,
  children,
}: {
  Icon: LucideIcon;
  to: string;
  children: ReactNode;
}) {
  return (
    <Link
      to={to}
      state={{ back: 'your chats' }}
      className="bg-tint mb-3 flex items-center gap-3 rounded-2xl px-3.5 py-3 hover:underline"
    >
      <Icon size={20} aria-hidden="true" className="text-brand shrink-0" />
      <span className="min-w-0 flex-1 wrap-anywhere">{children}</span>
      <ChevronRight size={18} aria-hidden="true" className="shrink-0" />
    </Link>
  );
}
