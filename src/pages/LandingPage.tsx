import {
  CheckCheck,
  CircleDashed,
  Gamepad2,
  KeyRound,
  ListChecks,
  Lock,
  Paperclip,
  Phone,
  RefreshCw,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Brand from '../components/Brand';
import Conversation from '../components/Conversation';
import RoomTile from '../components/RoomTile';

const CODE = 'https://github.com/muhammadahmad545-code/realtime-chat-ui';

const DETAILS: { Icon: LucideIcon; title: string; text: string }[] = [
  {
    Icon: Phone,
    title: 'Call each other',
    text: 'Voice and video calls with one press, and you can show your screen.',
  },
  {
    Icon: CircleDashed,
    title: 'Share your day',
    text: 'A status with a text or picture. It is gone after 24 hours.',
  },
  {
    Icon: ListChecks,
    title: 'Plan together',
    text: 'Checklists that everyone ticks off, polls, and events with answers.',
  },
  {
    Icon: CheckCheck,
    title: 'Know when it is read',
    text: 'See who is online, who is typing, and who has read your message.',
  },
  {
    Icon: RefreshCw,
    title: 'Works on slow internet',
    text: 'If you go offline, your message is sent when you are back online.',
  },
  {
    Icon: Paperclip,
    title: 'More than words',
    text: 'Pictures, documents, voice messages, stickers, places and contacts.',
  },
  {
    Icon: Gamepad2,
    title: 'Play games and split bills',
    text: 'Play games in a chat, and split a bill with your friends.',
  },
  {
    Icon: ShieldCheck,
    title: 'You run your group',
    text: 'Pick admins, mute or remove people, and handle reported messages.',
  },
];

export default function LandingPage() {
  useEffect(() => {
    document.title = 'Realtime Chat · Talk with your people';
  }, []);
  return (
    <div className="frame text-on-deep [&_:focus-visible]:outline-accent">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-4 sm:px-8">
        <Brand />
        <nav aria-label="Account" className="flex items-center gap-1">
          <Link
            to="/login"
            className="flex min-h-11 items-center rounded-xl px-4 font-semibold whitespace-nowrap hover:bg-white/10"
          >
            Sign in
          </Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-10 pb-20 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:pt-20 lg:pb-32">
          <div>
            <h1 className="text-6xl leading-[0.95] font-bold tracking-tight sm:text-7xl xl:text-8xl">
              Talk with your people.
            </h1>
            <p className="text-on-deep/85 mt-6 max-w-md text-xl">
              Groups, private messages and video calls. Free, in your browser,
              and no email address needed.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/register"
                className="bg-accent text-on-accent inline-flex min-h-13 items-center rounded-2xl px-7 text-lg font-bold transition hover:brightness-105 active:scale-[0.98]"
              >
                Create an account
              </Link>
            </div>
          </div>
          <Conversation />
        </section>

        <div className="bg-ground text-ink">
          <section className="mx-auto grid max-w-6xl gap-12 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:gap-20 lg:py-28">
            <div>
              <div className="mb-6 flex gap-2" aria-hidden="true">
                {[
                  { name: 'cricket', icon: '🏏' },
                  { name: 'films', icon: '🎬' },
                  { name: 'code', icon: '💻' },
                  { name: 'music', icon: '🎵' },
                ].map((room) => (
                  <RoomTile key={room.name} room={room} size={56} />
                ))}
              </div>
              <h2 className="text-4xl font-bold sm:text-5xl">
                Public groups anyone can join
              </h2>
              <p className="text-soft mt-4 max-w-md text-lg">
                Search what people are talking about and join with one click. If
                your topic is missing, start a group for it.
              </p>
            </div>
            <div>
              <span
                aria-hidden="true"
                className="bg-ink text-ground mb-6 grid size-14 place-items-center rounded-2xl"
              >
                <Lock size={26} />
              </span>
              <h2 className="text-4xl font-bold sm:text-5xl">
                Private groups for your people
              </h2>
              <p className="text-soft mt-4 max-w-md text-lg">
                Nobody else can see that the group exists. Send a link or invite
                someone by name, and replace the link whenever you want. To
                write to one person, search their username.
              </p>
            </div>
          </section>

          <section className="bg-side">
            <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 lg:py-24">
              <h2 className="max-w-xl text-4xl font-bold sm:text-5xl">
                Small things that make talking easy
              </h2>
              <dl className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {DETAILS.map(({ Icon, title, text }) => (
                  <div key={title} className="card p-6">
                    <dt className="font-display text-xl leading-snug font-bold">
                      <span
                        aria-hidden="true"
                        className="colour-sample mb-5 grid size-12 place-items-center rounded-2xl text-white"
                      >
                        <Icon size={22} />
                      </span>
                      {title}
                    </dt>
                    <dd className="text-soft mt-2">{text}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>

          <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8 lg:py-28">
            <div className="max-w-2xl">
              <KeyRound size={32} className="text-brand" aria-hidden="true" />
              <h2 className="mt-5 text-4xl font-bold sm:text-5xl">
                A username and a password. That is all we ask.
              </h2>
              <p className="text-soft mt-4 text-lg">
                Instead of your email address you get a recovery code to keep.
                You can see where you are signed in, sign out other devices, and
                delete your account whenever you like.
              </p>
              <Link
                to="/register"
                className="button mt-8 min-h-13 px-7 text-lg"
              >
                Create an account
              </Link>
            </div>
          </section>
        </div>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 sm:px-8">
        <Brand />
        <div className="flex flex-wrap gap-x-6">
          <Link
            to="/your-data"
            className="py-2 font-semibold underline underline-offset-4"
          >
            What happens with your data
          </Link>
          <a
            href={CODE}
            target="_blank"
            rel="noopener noreferrer"
            className="py-2 font-semibold underline underline-offset-4"
          >
            See the code on GitHub
          </a>
        </div>
      </footer>
    </div>
  );
}
