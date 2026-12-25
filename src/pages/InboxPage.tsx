import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Avatar from '../components/Avatar';
import ComingUp from '../components/ComingUp';
import Problem from '../components/Problem';
import Shell, { Page } from '../components/Shell';
import { useChat } from '../lib/chat';
import { timeAgo } from '../lib/dates';
import { GONE, isDirect, plainText, titleOf } from '../lib/messages';
import type { Notice } from '../lib/types';
import { useUi } from '../lib/ui';
import { useMinute } from '../lib/useMinute';

const WHAT = {
  mention: 'mentioned you in',
  reply: 'answered you in',
  invite: 'invites you to',
  report: 'reported a message in',
  reminder: 'wrote this in',
  event: 'has an event in',
};

export default function InboxPage() {
  const { inbox, inboxError, rooms, call, loadInbox } = useChat();
  useMinute();
  const { attempt } = useUi();
  const navigate = useNavigate();
  /** What was new when you came in keeps its mark until you leave the page. */
  const [fresh, setFresh] = useState<Set<string>>(new Set());

  // Looking at the page is reading it.
  useEffect(() => {
    if (!inbox?.unread) return;
    const ids = inbox.items.filter((n) => !n.read).map((n) => n._id);
    call('/notifications/read', { method: 'POST' })
      .then(() => {
        setFresh((old) => new Set([...old, ...ids]));
        loadInbox();
      })
      // It stays marked as new and is tried again next time.
      .catch(() => {});
  }, [inbox, call, loadInbox]);

  /** Reminders and events also come from conversations with one person. */
  const nameOf = (notice: Notice) => {
    const known = rooms?.find((r) => r.name === notice.room);
    if (known) return titleOf(known);
    return isDirect(notice.room) ? 'a conversation' : notice.title;
  };

  const accept = async ({ room }: Notice) => {
    if (await attempt(() => call(`/rooms/${room}/join`, { method: 'POST' }))) {
      navigate(`/chat/${room}`, { state: { came: true } });
    }
  };
  const decline = async ({ room }: Notice) => {
    await attempt(
      () => call(`/rooms/${room}/invitations/me`, { method: 'DELETE' }),
      'Invitation declined',
    );
    loadInbox();
  };

  return (
    <Shell title="Inbox">
      <Page title="Inbox">
        {!inbox && inboxError && (
          <Problem text={inboxError} onRetry={loadInbox} />
        )}
        {!inbox && !inboxError && (
          <p role="status" className="text-soft">
            Loading…
          </p>
        )}
        <ComingUp />
        {inbox?.items.length === 0 && (
          <div>
            <h2 className="text-xl font-bold">Nothing here yet</h2>
            <p className="text-soft mt-1 max-w-md">
              When someone writes your @name, answers you, invites you to a
              group or reports a message in a group you run, you find it here.
              Reminders and events come here too.
            </p>
          </div>
        )}
        <ul aria-label="Notifications" className="divide-line divide-y">
          {inbox?.items.map((notice) => (
            <li
              key={notice._id}
              className="relative flex items-start gap-3.5 py-4"
            >
              <Avatar user={notice.from} size={44} />
              <div className="min-w-0 flex-1">
                {notice.type === 'reminder' && (
                  <p className="font-semibold">Your reminder</p>
                )}
                <p className="wrap-anywhere">
                  <strong>
                    {notice.from.username === GONE
                      ? 'Someone'
                      : notice.from.name}
                  </strong>{' '}
                  {WHAT[notice.type]}{' '}
                  {notice.type === 'invite' ? (
                    <strong>{notice.title}</strong>
                  ) : (
                    <Link
                      className="font-semibold after:absolute after:inset-0"
                      to={`/chat/${notice.room}`}
                      state={
                        notice.type === 'report'
                          ? { came: true, panel: 'about' }
                          : { came: true, jump: notice.messageId }
                      }
                    >
                      {nameOf(notice)}
                    </Link>
                  )}
                </p>
                {notice.text && (
                  <p
                    dir="auto"
                    className="text-soft line-clamp-2 wrap-anywhere"
                  >
                    {plainText(notice.text)}
                  </p>
                )}
                {notice.type === 'invite' && (
                  <div className="mt-2 flex gap-2">
                    <button
                      className="button"
                      onClick={() => void accept(notice)}
                    >
                      Join
                    </button>
                    <button
                      className="button-quiet"
                      onClick={() => void decline(notice)}
                    >
                      No thanks
                    </button>
                  </div>
                )}
              </div>
              <span className="text-soft flex shrink-0 items-center gap-2 text-sm">
                {timeAgo(notice.createdAt)}
                {(fresh.has(notice._id) || !notice.read) && (
                  <span className="bg-accent size-2.5 rounded-full">
                    <span className="sr-only">New</span>
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </Page>
    </Shell>
  );
}
