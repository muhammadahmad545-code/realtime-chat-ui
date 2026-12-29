import { Flag, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Avatar from '../components/Avatar';
import Problem from '../components/Problem';
import Shell from '../components/Shell';
import { useReport } from '../components/useReport';
import { useChat } from '../lib/chat';
import { useOpenDirect } from '../lib/direct';
import type { Contact } from '../lib/types';
import { useLoad } from '../lib/useLoad';

/** Where somebody's own link leads: to write to them. */
export default function PersonPage() {
  const { username = '' } = useParams();
  const { me } = useChat();
  const openDirect = useOpenDirect();
  const report = useReport();
  const [busy, setBusy] = useState(false);
  const {
    data: person,
    error,
    status,
    reload,
  } = useLoad<Contact>(`/users/${encodeURIComponent(username)}`, {
    events: ['profile', 'blocked'],
  });
  // Anything else, such as a lost connection, says nothing about the link.
  const missing = status === 404 || status === 400;
  const mine = person?.username === me.username;
  return (
    <Shell title={person?.name ?? 'Chat'}>
      <main className="mx-auto flex h-full max-w-md flex-col items-start justify-center overflow-y-auto p-6">
        {error && !missing && <Problem text={error} onRetry={reload} />}
        {missing && (
          <>
            <h1 className="text-3xl font-bold">Nobody has this username</h1>
            <p role="alert" className="text-soft mt-2">
              Check the link, or ask the person who sent it for another.
            </p>
          </>
        )}
        {!person && !error && (
          <p role="status" className="text-soft">
            Loading…
          </p>
        )}
        {person && (
          <>
            <Avatar user={person} size={88} />
            <h1 className="mt-5 text-4xl font-bold wrap-anywhere">
              {person.name}
            </h1>
            <p className="text-soft">@{person.username}</p>
            {person.status && (
              <p dir="auto" className="mt-2 font-medium wrap-anywhere">
                {person.status}
              </p>
            )}
            {person.bio && (
              <p dir="auto" className="mt-2 wrap-anywhere whitespace-pre-wrap">
                {person.bio}
              </p>
            )}
            {mine ? (
              <p className="mt-6">
                This is what your friends see when they open your link.
              </p>
            ) : person.blocked ? (
              <p className="mt-6">
                You blocked {person.name}. To write to them, unblock them in{' '}
                <Link
                  to="/settings/blocked"
                  state={{ back: person.name }}
                  className="link"
                >
                  your settings
                </Link>
                .
              </p>
            ) : (
              <button
                className="button mt-6 w-full"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  await openDirect(person.username);
                  setBusy(false);
                }}
              >
                <MessageCircle size={18} aria-hidden="true" />
                Message {person.name}
              </button>
            )}
          </>
        )}
        {(person || error) && (
          <Link
            to={mine ? '/settings/invite' : '/'}
            replace
            className="button-plain mt-2 w-full justify-center"
          >
            {mine ? 'Back to your link' : 'Your chats'}
          </Link>
        )}
        {person && !mine && report.possible && (
          <button
            className="button-plain w-full justify-center"
            onClick={() =>
              report.start({
                kind: 'person',
                id: person.username,
                name: person.name,
              })
            }
          >
            <Flag size={18} aria-hidden="true" />
            {report.textFor(person.name)}
          </button>
        )}
        {report.dialog}
      </main>
    </Shell>
  );
}
