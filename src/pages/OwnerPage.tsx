import { Flag, UserRound, UsersRound } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import Avatar from '../components/Avatar';
import ProfileCard from '../components/ProfileCard';
import RoomTile from '../components/RoomTile';
import SearchField from '../components/SearchField';
import ConfirmPassword from '../components/settings/ConfirmPassword';
import Shell, { Page } from '../components/Shell';
import { Empty, Waiting } from '../components/States';
import { useChat } from '../lib/chat';
import { inSentence, longDate } from '../lib/dates';
import { keepPlaces, membersText, titleOf } from '../lib/messages';
import { useSite } from '../lib/site';
import { stillAt } from '../lib/stillAt';
import type { FoundRoom, User } from '../lib/types';
import { useUi } from '../lib/ui';
import { useDebounced } from '../lib/useDebounced';
import { useLoad } from '../lib/useLoad';

interface Numbers {
  people: number;
  newPeople: number;
  locked: number;
  groups: number;
  messages: number;
  usedMb: number | null;
  limitMb: number | null;
}
interface SiteReport {
  _id: string;
  kind: 'person' | 'group';
  about: string;
  name: string;
  /** Of a group. */
  description: string;
  members: number | null;
  isPublic: boolean;
  /** A username. */
  from: string;
  fromName: string;
  reason: string;
  createdAt: string;
}
interface AccountInfo extends User {
  since: string;
  lockedAt: string | null;
}

const PARTS = [
  ['reports', 'Reports'],
  ['people', 'Accounts'],
  ['groups', 'Public groups'],
] as const;

/** For the one person who looks after the website. */
export default function OwnerPage() {
  const { data: site, error, reload } = useSite();
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  const part = params.get('part') ?? 'reports';
  return (
    <Shell title="Owner tools">
      <Page title="Owner tools" up={{ to: '/settings', text: 'settings' }}>
        {!site ? (
          <Waiting error={error} onRetry={reload} />
        ) : !site.owner ? (
          <p role="alert">Only the owner of this website can open this page.</p>
        ) : (
          <>
            <Numbers />
            <div
              role="group"
              aria-label="Show"
              className="mb-5 flex flex-wrap gap-1"
            >
              {PARTS.map(([name, words]) => (
                <button
                  key={name}
                  aria-pressed={part === name}
                  className={`chip ${part === name ? 'chip-on' : ''}`}
                  onClick={() =>
                    setParams({ part: name }, { replace: true, state })
                  }
                >
                  {words}
                  {name === 'reports' && site.open > 0 && ` ${site.open}`}
                </button>
              ))}
            </div>
            {part === 'people' ? (
              <People />
            ) : part === 'groups' ? (
              <Groups />
            ) : (
              <Reports />
            )}
          </>
        )}
      </Page>
    </Shell>
  );
}

function Numbers() {
  const { data, error } = useLoad<Numbers>('/owner', { events: ['site'] });
  const space =
    data?.usedMb &&
    (data.limitMb
      ? `${data.usedMb} of ${data.limitMb} MB`
      : `${data.usedMb} MB`);
  const all: [string, ReactNode, string?][] = [
    [
      'Accounts',
      data?.people,
      data &&
        `${data.newPeople} new this week${data.locked ? `, ${data.locked} locked` : ''}`,
    ],
    ['Groups', data?.groups],
    ['Messages', data?.messages],
    ['Space used', space || (data && 'Not known')],
  ].map((one) => one as [string, ReactNode, string?]);
  return (
    <dl className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {all.map(([name, value, note]) => (
        <div key={name} className="card p-4">
          <dt className="text-soft text-sm">{name}</dt>
          <dd className="font-display text-xl font-bold tabular-nums">
            {value ?? (error ? '–' : '…')}
          </dd>
          {note && <dd className="text-soft text-xs">{note}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** As many as the server sends at once. */
const MOST = { reports: 100, people: 50, groups: 60 };

function More({
  shown,
  most,
  hint,
}: {
  shown: number;
  most: number;
  hint: string;
}) {
  if (shown < most) return null;
  return <p className="text-soft mt-4 text-sm">There may be more. {hint}</p>;
}

/** The search of a list, kept in the address for the way back. */
function useSearch() {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const inAddress = params.get('q') ?? '';
  const [text, setText] = useState(inAddress);
  const query = useDebounced(text.trim());
  useEffect(() => {
    if (query === inAddress || !stillAt('/owner')) return;
    setParams(
      (now) => {
        if (query) now.set('q', query);
        else now.delete('q');
        return now;
      },
      { replace: true, state },
    );
  }, [query, inAddress, setParams, state]);
  return { text, setText, query: encodeURIComponent(query) };
}

/** What the owner can do, each after a question. True when it was done. */
function useOwnerActions() {
  const { call } = useChat();
  const { attempt, confirm } = useUi();
  return {
    lock: async (username: string, name: string) =>
      (await confirm({
        title: `Lock the account of ${name}?`,
        text: 'They are signed out everywhere and cannot sign in until you unlock it. Their messages stay, but their statuses, their reports and the messages they planned for later are deleted.',
        action: 'Lock account',
        danger: true,
      })) &&
      attempt(
        () =>
          call(`/owner/locked/${encodeURIComponent(username)}`, {
            method: 'PUT',
          }),
        `The account of ${name} is locked`,
      ),
    unlock: (username: string, name: string) =>
      attempt(
        () =>
          call(`/owner/locked/${encodeURIComponent(username)}`, {
            method: 'DELETE',
          }),
        `${name} can sign in again`,
      ),
    deleteGroup: async (address: string, title: string, members: number) =>
      (await confirm({
        title: `Delete ${title}?`,
        text: `It is deleted for everyone (${membersText(members)}), with all its messages. This cannot be undone.`,
        action: 'Delete group',
        danger: true,
      })) &&
      attempt(
        () => call(`/owner/groups/${address}`, { method: 'DELETE' }),
        `${title} is deleted`,
      ),
  };
}

function Reports() {
  const { call } = useChat();
  const { attempt } = useUi();
  const { lock, deleteGroup } = useOwnerActions();
  const [profile, setProfile] = useState('');
  const { data, error, reload } = useLoad<SiteReport[]>('/owner/reports', {
    events: ['site'],
  });
  if (!data) return <Waiting error={error} onRetry={reload} />;
  if (!data.length) {
    return (
      <Empty Icon={Flag} title="No reports">
        When someone reports a person or a group to you, you find it here.
      </Empty>
    );
  }
  return (
    <>
      <ul aria-label="Reports" className="card-list">
        {data.map(
          ({ _id, kind, about, name, members, isPublic, ...report }) => (
            <li key={_id}>
              <p className="wrap-anywhere">
                <strong>{name}</strong>{' '}
                <span className="text-soft">
                  {kind === 'person'
                    ? `@${about}`
                    : `${isPublic ? 'Public' : 'Private'} group, ${membersText(members ?? 0)}`}
                </span>
              </p>
              {report.description && (
                <p dir="auto" className="text-soft text-sm wrap-anywhere">
                  {report.description}
                </p>
              )}
              <p dir="auto" className="mt-1 wrap-anywhere">
                {report.reason || 'No reason was given.'}
              </p>
              <p className="text-soft mt-1 text-sm wrap-anywhere">
                Reported by{' '}
                <button
                  className="link"
                  onClick={() => setProfile(report.from)}
                >
                  {report.fromName}
                </button>{' '}
                {report.fromName !== report.from && `(@${report.from}) `}
                {inSentence(report.createdAt)}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {kind === 'person' ? (
                  <button
                    className="button-quiet button-small"
                    aria-label={`See the profile of ${name}`}
                    onClick={() => setProfile(about)}
                  >
                    See profile
                  </button>
                ) : (
                  isPublic && (
                    <Link
                      className="button-quiet button-small"
                      to={`/chat/${about}`}
                      state={{ came: true }}
                      aria-label={`Open ${name}`}
                    >
                      Open the group
                    </Link>
                  )
                )}
                <button
                  className="button-quiet button-small text-danger"
                  aria-label={
                    kind === 'person'
                      ? `Lock the account of ${name}`
                      : `Delete ${name}`
                  }
                  onClick={async () => {
                    const done =
                      kind === 'person'
                        ? await lock(about, name)
                        : await deleteGroup(about, name, members ?? 0);
                    if (done) reload();
                  }}
                >
                  {kind === 'person' ? 'Lock account' : 'Delete group'}
                </button>
                <button
                  className="button-quiet button-small"
                  aria-label={`Close the report about ${name}`}
                  onClick={async () => {
                    const done = await attempt(
                      () => call(`/owner/reports/${_id}`, { method: 'DELETE' }),
                      'Report closed',
                    );
                    if (done) reload();
                  }}
                >
                  Close report
                </button>
              </div>
            </li>
          ),
        )}
      </ul>
      <More
        shown={data.length}
        most={MOST.reports}
        hint="Older reports appear when you close some of these."
      />
      {profile && (
        <ProfileCard
          username={profile}
          room={null}
          onClose={() => setProfile('')}
        />
      )}
    </>
  );
}

function People() {
  const { me, call } = useChat();
  const { toast } = useUi();
  const { lock, unlock } = useOwnerActions();
  const { text, setText, query } = useSearch();
  const [locked, setLocked] = useState(false);
  const [removing, setRemoving] = useState<AccountInfo | null>(null);
  const { data, error, current, reload } = useLoad<AccountInfo[]>(
    `/owner/people?q=${query}&locked=${locked}`,
    { events: ['site'] },
  );
  return (
    <>
      <SearchField label="Search accounts" value={text} onText={setText} />
      <label className="my-4 flex min-h-11 w-fit items-center gap-2.5">
        <input
          type="checkbox"
          className="size-5"
          checked={locked}
          onChange={(event) => setLocked(event.target.checked)}
        />
        Only locked accounts
      </label>
      {!data && <Waiting error={error} onRetry={reload} />}
      {data?.length === 0 && (
        <Empty Icon={UserRound} title="No accounts found">
          {locked
            ? 'Accounts that you lock are listed here.'
            : 'Try another name or username.'}
        </Empty>
      )}
      <ul
        aria-label="Accounts"
        aria-busy={!current}
        className={`card-list ${data?.length ? '' : 'hidden'}`}
      >
        {data?.map((one) => (
          <li
            key={one.username}
            className="flex flex-wrap items-center gap-x-3.5 gap-y-3"
          >
            <Avatar user={one} size={44} />
            <div className="min-w-0 flex-1 basis-44">
              <p className="truncate font-semibold">{one.name}</p>
              <p className="text-soft truncate text-sm">@{one.username}</p>
              <p className="text-soft text-sm">
                {one.lockedAt
                  ? `Locked on ${longDate(one.lockedAt)}`
                  : `Here since ${longDate(one.since)}`}
              </p>
            </div>
            {one.username === me.username ? (
              <span className="text-soft text-sm">You</span>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button
                  className={`button-quiet button-small ${one.lockedAt ? '' : 'text-danger'}`}
                  aria-label={`${one.lockedAt ? 'Unlock' : 'Lock'} ${one.name}`}
                  onClick={async () => {
                    const act = one.lockedAt ? unlock : lock;
                    if (await act(one.username, one.name)) reload();
                  }}
                >
                  {one.lockedAt ? 'Unlock' : 'Lock account'}
                </button>
                {/* First locked, so that nobody deletes the wrong one in a hurry. */}
                {one.lockedAt && (
                  <button
                    className="button-quiet button-small text-danger"
                    aria-label={`Delete the account of ${one.name}`}
                    onClick={() => setRemoving(one)}
                  >
                    Delete for good
                  </button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      <More
        shown={data?.length ?? 0}
        most={MOST.people}
        hint="Search to find older accounts."
      />
      {removing && (
        <ConfirmPassword
          title={`Delete the account of ${removing.name}?`}
          text="Their profile is gone, and their messages stay without their name. Nobody can use this username again. This cannot be undone."
          action="Delete for good"
          danger
          onClose={() => setRemoving(null)}
          onConfirm={async (password) => {
            const { username, name } = removing;
            await call(`/owner/people/${encodeURIComponent(username)}/delete`, {
              method: 'POST',
              body: { password },
            });
            setRemoving(null);
            toast(`The account of ${name} is deleted`);
            reload();
          }}
        />
      )}
    </>
  );
}

function Groups() {
  const { deleteGroup } = useOwnerActions();
  const { text, setText, query } = useSearch();
  const { data, error, current, reload } = useLoad<FoundRoom[]>(
    `/discover?q=${query}`,
    { events: ['site'], merge: keepPlaces },
  );
  return (
    <>
      <SearchField
        label="Search public groups"
        className="mb-5"
        value={text}
        onText={setText}
      />
      {!data && <Waiting error={error} onRetry={reload} />}
      {data?.length === 0 && (
        <Empty Icon={UsersRound} title="No public groups found">
          Private groups are not listed. You only hear about one when somebody
          in it reports it.
        </Empty>
      )}
      <ul
        aria-label="Public groups"
        aria-busy={!current}
        className={`card-list ${data?.length ? '' : 'hidden'}`}
      >
        {data?.map((room) => {
          const title = titleOf({ ...room, person: null });
          return (
            <li
              key={room.name}
              className="flex flex-wrap items-center gap-x-3.5 gap-y-3"
            >
              <RoomTile room={room} />
              <div className="min-w-0 flex-1 basis-44">
                <p dir="auto" className="truncate font-semibold">
                  {title}
                </p>
                <p className="text-soft text-sm">
                  {membersText(room.memberCount)}
                </p>
                {room.description && (
                  <p dir="auto" className="text-soft text-sm wrap-anywhere">
                    {room.description}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  className="button-quiet button-small"
                  to={`/chat/${room.name}`}
                  state={{ came: true }}
                  aria-label={`Open ${title}`}
                >
                  Open the group
                </Link>
                <button
                  className="button-quiet button-small text-danger"
                  aria-label={`Delete ${title}`}
                  onClick={async () => {
                    if (await deleteGroup(room.name, title, room.memberCount)) {
                      reload();
                    }
                  }}
                >
                  Delete group
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <More
        shown={data?.length ?? 0}
        most={MOST.groups}
        hint="Search to find other groups."
      />
    </>
  );
}
