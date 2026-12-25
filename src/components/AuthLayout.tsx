import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import Brand from './Brand';
import Conversation from './Conversation';

/** Signing in, signing up and getting back in all look the same. */
export default function AuthLayout({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh">
      <aside
        aria-label="What it looks like"
        className="bg-deep text-on-deep hidden w-[46%] shrink-0 flex-col justify-center overflow-hidden px-12 py-10 lg:flex xl:px-20"
      >
        <p className="font-display mb-10 max-w-md text-5xl leading-[1.05] font-bold tracking-tight">
          Talk with your people.
        </p>
        <Conversation />
      </aside>
      <main className="flex flex-1 flex-col items-center p-6 sm:justify-center">
        <div className="w-full max-w-sm">
          <Link
            to="/"
            className="mb-10 inline-block rounded-xl"
            aria-label="Realtime Chat, start page"
          >
            <Brand />
          </Link>
          <h1 className="mb-6 text-4xl font-bold">{title}</h1>
          {children}
        </div>
      </main>
    </div>
  );
}
