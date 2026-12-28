import {
  ArrowLeft,
  Bell,
  CircleDashed,
  Compass,
  MessagesSquare,
  Star,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useChat } from '../lib/chat';
import { titleOf } from '../lib/messages';
import { isUnseen } from '../lib/statuses';
import { useSideBySide } from '../lib/useMedia';
import { SEARCH_ID } from './RoomList';
import Avatar from './Avatar';
import Dialog from './Dialog';
import Shortcuts from './Shortcuts';

const YOUR_CHATS = 'your chats';
const icon = (Icon: LucideIcon) => <Icon size={22} aria-hidden="true" />;

/** Where "Chats" leads: next to the list, the conversation you had open is still there. */
function useChatsPath() {
  const { rooms, lastChat } = useChat();
  const sideBySide = useSideBySide();
  const known = rooms?.some((room) => room.name === lastChat);
  return sideBySide && known ? `/chat/${lastChat}` : '/';
}

/** The parts of the app: on the left, or on a phone along the bottom. */
export default function Shell({
  title,
  children,
  hideNavOnPhone,
}: {
  title: string;
  children: ReactNode;
  /** In an open chat a phone needs all its height. */
  hideNavOnPhone?: boolean;
}) {
  const { me, rooms, activity, statuses } = useChat();
  const { pathname, state } = useLocation() as {
    pathname: string;
    state: CameFrom | null;
  };
  const navigate = useNavigate();
  const chats = useChatsPath();
  const unread =
    rooms?.reduce(
      (sum, room) =>
        sum +
        ((room.notify === 'all' && !room.archived
          ? room.unread
          : room.mentions) || Number(room.marked)),
      0,
    ) ?? 0;
  const notices = activity?.unread ?? 0;
  /** People with something you have not seen. */
  const news = statuses.filter((one) => !one.mine && isUnseen(one)).length;

  useEffect(() => {
    const count = unread > 99 ? '99+' : unread;
    document.title = `${unread ? `(${count}) ` : ''}${title} · Realtime Chat`;
    return () => {
      document.title = 'Realtime Chat';
    };
  }, [title, unread]);

  const [helping, setHelping] = useState(false);
  // Alt with an arrow goes through your chats, Ctrl with / shows all keys.
  const list = useRef(rooms);
  useEffect(() => {
    list.current = rooms && rooms.filter((room) => !room.archived);
  }, [rooms]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return;
      if (event.key === '/' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        setHelping(true);
      }
      const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
      const only = !event.ctrlKey && !event.metaKey && !event.shiftKey;
      const chats = list.current;
      if (!step || !event.altKey || !only || !chats?.length) return;
      event.preventDefault();
      // The address itself: two quick presses come before the page is drawn again.
      const { pathname } = window.location;
      const at = chats.findIndex((r) => pathname === `/chat/${r.name}`);
      const next = at < 0 ? 0 : (at + step + chats.length) % chats.length;
      navigate(`/chat/${chats[next]!.name}`, { state: { came: true } });
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [navigate]);

  // Ctrl+K, or on a Mac Command+K, leads to the search from anywhere.
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const wanted =
        event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey);
      if (!wanted || document.querySelector('dialog[open]')) return;
      event.preventDefault();
      const field = document.getElementById(SEARCH_ID);
      if (field?.offsetParent) field.focus();
      else navigate('/', { state: { search: true } });
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [navigate]);

  const inChats = pathname === '/' || pathname.startsWith('/chat');
  const open = rooms?.find((room) => pathname === `/chat/${room.name}`);
  const here =
    {
      '/discover': 'Discover',
      '/activity': 'Activity',
      '/starred': 'starred messages',
      '/status': 'Status',
      '/events': 'events',
      '/bills': 'bills',
      '/settings': 'settings',
    }[pathname] ??
    (pathname.startsWith('/settings/')
      ? 'settings'
      : open
        ? titleOf(open)
        : YOUR_CHATS);
  /** Tells the next page what to go back to. Pressing the page you are on changes nothing. */
  const link = (to: string) =>
    pathname === to
      ? { to, replace: true, state }
      : { to, state: { back: here } };
  const item = (
    to: string,
    picture: ReactNode,
    text: string,
    count = 0,
    /** Also on the pages below it. */
    inside?: boolean,
  ) => (
    <NavLink
      {...(inside ? { to } : link(to))}
      end={to !== '/settings'}
      aria-current={inside ? 'page' : undefined}
      className={({ isActive }) =>
        `nav-item ${(inside ?? isActive) ? 'nav-item-on' : ''}`
      }
    >
      <span className="nav-picture">{picture}</span>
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
    <div className="frame flex h-full flex-col-reverse md:flex-row">
      <nav
        aria-label="Main"
        className={`nav flex shrink-0 gap-1 px-2 py-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] md:w-[88px] md:flex-col md:px-2 md:py-4 ${hideNavOnPhone ? 'max-md:hidden' : ''}`}
      >
        <Link
          to="/"
          aria-label="Home page"
          data-tip="Home page"
          className="mx-auto mb-4 rounded-xl max-md:hidden"
        >
          <img src="/icon.svg" alt="" className="size-10" />
        </Link>
        {item(chats, icon(MessagesSquare), 'Chats', unread, inChats)}
        {item('/status', icon(CircleDashed), 'Status', news)}
        {item('/discover', icon(Compass), 'Discover')}
        {item('/activity', icon(Bell), 'Activity', notices)}
        {/* A phone has room for five. There it is in the menu above your chats. */}
        <span className="contents max-md:hidden">
          {item('/starred', icon(Star), 'Starred')}
        </span>
        <span className="grow max-md:hidden" />
        {item('/settings', <Avatar user={me} size={24} />, 'Settings')}
      </nav>
      <div className="sheet">{children}</div>
      {helping && (
        <Dialog title="Keyboard shortcuts" onClose={() => setHelping(false)}>
          <Shortcuts />
        </Dialog>
      )}
    </div>
  );
}

/** What the page before this one was called. */
export interface CameFrom {
  back?: string;
}

/** A normal scrolling page inside the app. */
export function Page({
  title,
  action,
  up,
  children,
}: {
  title: string;
  action?: ReactNode;
  /** Where it leads back to when it was opened directly. */
  up?: { to: string; text: string };
  children: ReactNode;
}) {
  const { state } = useLocation() as { state: CameFrom | null };
  const navigate = useNavigate();
  const chats = useChatsPath();
  const back = (
    <>
      <ArrowLeft size={18} aria-hidden="true" className="shrink-0" />
      <span className="truncate">
        Back to {state?.back ?? up?.text ?? YOUR_CHATS}
      </span>
    </>
  );
  const look = 'button-plain -ml-3 mb-3 max-w-full';
  return (
    <main className="bg-canvas h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl px-4 pt-[max(1.25rem,var(--safe-top))] pb-12 sm:px-8 sm:pt-10">
        {state?.back ? (
          <button className={look} onClick={() => navigate(-1)}>
            {back}
          </button>
        ) : (
          <Link to={up?.to ?? chats} className={look}>
            {back}
          </Link>
        )}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
          {action}
        </div>
        {children}
      </div>
    </main>
  );
}
