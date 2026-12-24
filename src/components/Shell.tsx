import {
  ArrowLeft,
  Bell,
  Compass,
  MessagesSquare,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useChat } from '../lib/chat';
import Avatar from './Avatar';

/** The four parts of the app: on the left, or on a phone along the bottom. */
export default function Shell({
  title,
  children,
  hideNavOnPhone,
}: {
  title: string;
  children: ReactNode;
  /** In an open room a phone needs all its height. */
  hideNavOnPhone?: boolean;
}) {
  const { me, rooms, inbox } = useChat();
  const { pathname } = useLocation();
  const unread =
    rooms?.reduce(
      (sum, room) =>
        sum + (room.notify === 'all' ? room.unread : room.mentions),
      0,
    ) ?? 0;
  const notices = inbox?.unread ?? 0;

  useEffect(() => {
    const count = unread > 99 ? '99+' : unread;
    document.title = `${unread ? `(${count}) ` : ''}${title} · Realtime Chat`;
    return () => {
      document.title = 'Realtime Chat';
    };
  }, [title, unread]);

  const inChats = pathname === '/' || pathname.startsWith('/chat');
  const item = (
    to: string,
    Icon: LucideIcon,
    text: string,
    count = 0,
    active?: boolean,
  ) => (
    <NavLink
      to={to}
      end
      aria-current={active ? 'page' : undefined}
      className={({ isActive }) =>
        `relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold transition-colors md:w-full md:flex-none md:py-2 ${
          (active ?? isActive)
            ? 'bg-white/14 text-white'
            : 'text-on-deep/75 hover:bg-white/8 hover:text-white'
        }`
      }
    >
      <Icon size={22} aria-hidden="true" />
      {text}
      {count > 0 && (
        <span className="bg-accent text-on-accent absolute top-1 left-1/2 ml-1.5 min-w-4.5 rounded-full px-1 text-center text-[0.68rem] leading-4.5 font-bold">
          {count > 99 ? '99+' : count}
          <span className="sr-only"> new</span>
        </span>
      )}
    </NavLink>
  );

  return (
    <div className="flex h-dvh flex-col-reverse md:flex-row">
      <nav
        aria-label="Main"
        className={`bg-deep flex shrink-0 gap-1 px-2 py-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] md:w-22 md:flex-col md:px-2 md:py-4 ${hideNavOnPhone ? 'max-md:hidden' : ''}`}
      >
        <img
          src="/icon.svg"
          alt=""
          className="mx-auto mb-4 size-10 max-md:hidden"
        />
        {item('/', MessagesSquare, 'Chats', unread, inChats)}
        {item('/discover', Compass, 'Discover')}
        {item('/inbox', Bell, 'Inbox', notices)}
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            `flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold transition-colors md:mt-auto md:w-full md:flex-none md:py-2 ${
              isActive
                ? 'bg-white/14 text-white'
                : 'text-on-deep/75 hover:bg-white/8 hover:text-white'
            }`
          }
        >
          <Avatar user={me} size={24} />
          You
        </NavLink>
      </nav>
      <div className="min-h-0 min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** Given to a page that was opened from inside another one: what to go back to. */
export interface CameFrom {
  back?: string;
}

/** A normal scrolling page inside the app. */
export function Page({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const { state } = useLocation() as { state: CameFrom | null };
  const navigate = useNavigate();
  return (
    <main className="h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-12 sm:px-8 sm:pt-10">
        {state?.back && (
          <button
            className="button-plain -ml-3 mb-3 max-w-full"
            onClick={() => navigate(-1)}
          >
            <ArrowLeft size={18} aria-hidden="true" className="shrink-0" />
            <span className="truncate">Back to {state.back}</span>
          </button>
        )}
        <div className="mb-5 flex items-center justify-between gap-3">
          <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
          {action}
        </div>
        {children}
      </div>
    </main>
  );
}
