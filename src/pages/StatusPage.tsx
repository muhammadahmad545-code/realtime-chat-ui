import { CircleDashed, Plus } from 'lucide-react';
import { useState } from 'react';
import Avatar from '../components/Avatar';
import Shell, { Page } from '../components/Shell';
import { Empty } from '../components/States';
import StatusAvatar from '../components/StatusAvatar';
import StatusDialog from '../components/StatusDialog';
import { useStatusViewer } from '../components/useStatusViewer';
import { imageUrl } from '../lib/api';
import { useChat } from '../lib/chat';
import { timeAgo } from '../lib/dates';
import { isUnseen, othersFirst } from '../lib/statuses';
import type { PersonStatuses } from '../lib/types';
import { useMinute } from '../lib/useMinute';

/** What you and the people you write with show for a day. */
export default function StatusPage() {
  const { me, statuses } = useChat();
  useMinute();
  const [adding, setAdding] = useState(false);
  const { show, viewer } = useStatusViewer();
  const mine = statuses.find((one) => one.mine);
  const others = othersFirst(statuses);
  const add = () => setAdding(true);
  return (
    <Shell title="Status">
      <Page
        title="Status"
        action={
          <button className="button" onClick={add}>
            <Plus size={19} aria-hidden="true" /> New status
          </button>
        }
      >
        <section aria-label="Your status" className="card mb-8 p-2">
          <button
            className="hover:bg-field flex w-full items-center gap-4 rounded-xl p-2.5 text-left transition-colors"
            onClick={() => (mine ? show(me.username) : add())}
          >
            <StatusAvatar user={me} size={58} />
            <span className="min-w-0">
              <span className="block text-lg font-bold">Your status</span>
              <span className="text-soft block">
                {mine
                  ? `${mine.items.length === 1 ? 'One' : mine.items.length} on show, the last from ${timeAgo(mine.items.at(-1)!.createdAt).toLowerCase()}`
                  : 'Show a text or a picture for 24 hours'}
              </span>
            </span>
          </button>
        </section>
        {others.length > 0 ? (
          <section aria-label="From people you chat with">
            <h2 className="mb-3 text-xl font-bold">
              From people you chat with
            </h2>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-3">
              {others.map((one) => (
                <li key={one.user.username}>
                  <Preview
                    person={one}
                    onOpen={() => show(one.user.username)}
                  />
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <Empty
            Icon={CircleDashed}
            title="No statuses from other people right now"
          >
            When someone you chat with adds a status, you can see it here for 24
            hours.
          </Empty>
        )}
        {adding && <StatusDialog onClose={() => setAdding(false)} />}
        {viewer}
      </Page>
    </Shell>
  );
}

function Preview({
  person,
  onOpen,
}: {
  person: PersonStatuses;
  onOpen: () => void;
}) {
  const { user, items } = person;
  const last = items.at(-1)!;
  const fresh = isUnseen(person);
  return (
    <button
      data-colour={last.colour || undefined}
      className="status-paper shadow-card hover:shadow-float relative flex aspect-3/4 w-full flex-col overflow-hidden rounded-2xl p-3 text-left text-white transition duration-200 hover:-translate-y-0.5"
      aria-label={`Status of ${user.name}${fresh ? ', new' : ''}`}
      onClick={onOpen}
    >
      {last.image && (
        <img
          src={imageUrl(last.image.id)}
          alt=""
          loading="lazy"
          className="absolute inset-0 size-full object-cover"
        />
      )}
      <span
        className={`relative w-fit rounded-full p-0.5 ${fresh ? 'bg-accent' : 'bg-white/45'}`}
      >
        <Avatar user={user} size={38} />
      </span>
      {!last.image && (
        <span
          dir="auto"
          className="font-display relative my-auto line-clamp-4 text-center font-bold wrap-anywhere"
        >
          {last.text}
        </span>
      )}
      <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/75 to-transparent px-3 pt-8 pb-2.5 leading-tight">
        <span className="block truncate font-bold">{user.name}</span>
        <span className="block text-sm text-white/90">
          {timeAgo(last.createdAt)}
        </span>
      </span>
    </button>
  );
}
