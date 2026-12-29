import {
  Bell,
  CalendarDays,
  ChevronRight,
  Database,
  Download,
  Eye,
  Keyboard,
  KeyRound,
  LogOut,
  MessageSquareText,
  Palette,
  ReceiptText,
  ShieldBan,
  ShieldCheck,
  Star,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import Avatar from '../components/Avatar';
import Dialog from '../components/Dialog';
import Account from '../components/settings/Account';
import Appearance from '../components/settings/Appearance';
import Blocked from '../components/settings/Blocked';
import ChatSettings from '../components/settings/ChatSettings';
import InviteFriend from '../components/settings/InviteFriend';
import NotificationSettings from '../components/settings/Notifications';
import Privacy from '../components/settings/Privacy';
import ProfileForm from '../components/settings/ProfileForm';
import Shell, { Page } from '../components/Shell';
import Shortcuts from '../components/Shortcuts';
import { useChat } from '../lib/chat';
import { isApplePhone, isInstalled, useInstall } from '../lib/install';
import { reportsText, useSite } from '../lib/site';
import { useSignOut } from '../lib/useSignOut';

/** Each part has a page of its own: its title, what it is for, and what it shows. */
const PARTS: Record<string, [string, string, ReactNode]> = {
  profile: [
    'Your profile',
    'Everyone who can see you sees this.',
    <ProfileForm key="" />,
  ],
  appearance: ['Appearance', 'Only on this device.', <Appearance key="" />],
  notifications: ['Notifications', '', <NotificationSettings key="" />],
  chats: [
    'Writing and chat list',
    'Only on this device.',
    <ChatSettings key="" />,
  ],
  invite: [
    'Invite a friend',
    'Send your own link. Whoever opens it can write to you right away.',
    <InviteFriend key="" />,
  ],
  blocked: [
    'Blocked people',
    'They cannot message you directly or invite you to groups.',
    <Blocked key="" />,
  ],
  privacy: [
    'Privacy',
    'What other people can see about you.',
    <Privacy key="" />,
  ],
  account: ['Account', '', <Account key="" />],
};

export default function SettingsPage() {
  const { part } = useParams();
  if (!part) return <Menu />;
  if (!Object.hasOwn(PARTS, part)) return <Navigate to="/settings" replace />;
  const [title, text, content] = PARTS[part]!;
  return (
    <Shell title={title}>
      <Page title={title} up={{ to: '/settings', text: 'settings' }}>
        {text && <p className="text-soft -mt-3 mb-5">{text}</p>}
        <div className="card p-5 sm:p-7">{content}</div>
      </Page>
    </Shell>
  );
}

const ROW =
  '-mx-4 -my-3.5 flex min-h-17 w-[calc(100%+2rem)] items-center gap-4 px-4 py-2.5 text-left transition-colors hover:bg-field focus-visible:-outline-offset-2';

function RowText({
  Icon,
  title,
  text,
  arrow = true,
}: {
  Icon: LucideIcon;
  title: string;
  text: string;
  arrow?: boolean;
}) {
  return (
    <>
      <span className="bg-tint text-brand grid size-11 shrink-0 place-items-center rounded-xl">
        <Icon size={21} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="text-soft block text-sm">{text}</span>
      </span>
      {arrow && (
        <ChevronRight
          size={19}
          aria-hidden="true"
          className="text-soft shrink-0"
        />
      )}
    </>
  );
}

function Menu() {
  const { me } = useChat();
  const signOut = useSignOut();
  const install = useInstall();
  const { data: site } = useSite();
  const [showing, setShowing] = useState<'keys' | 'app' | null>(null);
  const page = (to: string, Icon: LucideIcon, title: string, text: string) => (
    <li>
      <Link to={to} state={{ back: 'settings' }} className={ROW}>
        <RowText Icon={Icon} title={title} text={text} />
      </Link>
    </li>
  );
  const button = (
    Icon: LucideIcon,
    title: string,
    text: string,
    act: () => void,
  ) => (
    <li>
      <button className={ROW} onClick={act}>
        <RowText Icon={Icon} title={title} text={text} arrow={false} />
      </button>
    </li>
  );
  return (
    <Shell title="Settings">
      <Page title="Settings">
        <Link
          to="/settings/profile"
          state={{ back: 'settings' }}
          className="card hover:border-brand/40 mb-4 flex items-center gap-4 p-4 transition-colors"
        >
          <Avatar user={me} size={64} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xl font-bold">{me.name}</span>
            <span className="text-soft block truncate">@{me.username}</span>
            <span dir="auto" className="block truncate">
              {me.status || 'Edit your profile'}
            </span>
          </span>
          <ChevronRight
            size={20}
            aria-hidden="true"
            className="text-soft shrink-0"
          />
        </Link>
        <ul aria-label="Your app" className="card-list">
          {page(
            '/settings/appearance',
            Palette,
            'Appearance',
            'Colours, font, text size, your own photo as background',
          )}
          {page(
            '/settings/notifications',
            Bell,
            'Notifications',
            'Sounds, ringtone, quiet hours',
          )}
          {page(
            '/settings/chats',
            MessageSquareText,
            'Writing and chat list',
            'Enter key, quick emojis, what your list shows',
          )}
        </ul>
        {site?.owner && (
          <ul aria-label="Your website" className="card-list mt-4">
            {page(
              '/owner',
              ShieldCheck,
              'Owner tools',
              site.open
                ? reportsText(site.open)
                : 'Reports, accounts and groups',
            )}
          </ul>
        )}
        <ul aria-label="Your things" className="card-list mt-4">
          {page(
            '/events',
            CalendarDays,
            'Events',
            'What is planned in your chats',
          )}
          {page(
            '/bills',
            ReceiptText,
            'Bills',
            'What you have to pay, and what others have to pay you',
          )}
          {page(
            '/starred',
            Star,
            'Starred messages',
            'With your reminders and messages for later',
          )}
          {page(
            '/settings/invite',
            UserPlus,
            'Invite a friend',
            'Your own link and QR code',
          )}
        </ul>
        <ul aria-label="Safety" className="card-list mt-4">
          {page(
            '/settings/privacy',
            Eye,
            'Privacy',
            'Who can see your last seen, online and “Seen”',
          )}
          {page(
            '/settings/blocked',
            ShieldBan,
            'Blocked people',
            'Who cannot write to you',
          )}
          {page(
            '/settings/account',
            KeyRound,
            'Account',
            'Password, two-step sign-in, devices, delete account',
          )}
          {page(
            '/your-data',
            Database,
            'What happens with your data',
            'What we keep, and who can read it',
          )}
        </ul>
        <ul aria-label="On this device" className="card-list mt-4">
          {button(
            Keyboard,
            'Keyboard shortcuts',
            'See all shortcuts. You can also press Ctrl and /',
            () => setShowing('keys'),
          )}
          {/* Only where the browser can do it, and not in the installed app itself. */}
          {!isInstalled() &&
            (install || isApplePhone()) &&
            button(
              Download,
              'Install the app',
              'On your home screen or desktop, in its own window',
              () => (install ? void install() : setShowing('app')),
            )}
          {button(LogOut, 'Sign out', 'On this device', () => void signOut())}
        </ul>
      </Page>
      {showing === 'keys' && (
        <Dialog title="Keyboard shortcuts" onClose={() => setShowing(null)}>
          <Shortcuts />
        </Dialog>
      )}
      {showing === 'app' && (
        <Dialog title="Install the app" onClose={() => setShowing(null)}>
          <p>Press Share in Safari, then “Add to Home Screen”.</p>
        </Dialog>
      )}
    </Shell>
  );
}
