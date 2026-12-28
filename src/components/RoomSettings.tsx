import {
  LogOut,
  Megaphone,
  Pencil,
  Trash2,
  UserPlus,
  UsersRound,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { imageUrl } from '../lib/api';
import { useChat } from '../lib/chat';
import { longDate } from '../lib/dates';
import { isBlank, titleOf } from '../lib/messages';
import type { Picture, RoomDetails, RoomSummary, User } from '../lib/types';
import { useUi } from '../lib/ui';
import { useDraft } from '../lib/useDraft';
import { useListActions } from '../lib/useListActions';
import { useLoad } from '../lib/useLoad';
import { ChoiceRows, ContentRows, Row, Rows, Switch } from './ChatRows';
import { CapacityField, MAX_TITLE } from './CreateRoomDialog';
import GroupPicture from './GroupPicture';
import { MemberList, mayInvite, type PanelName } from './RoomPanel';
import Reports from './Reports';
import RoomTile from './RoomTile';
import SaveBar from './SaveBar';
import TimerChoice from './TimerChoice';
import VisibilityPicker from './VisibilityPicker';

const SHOWN = 6;

/** Group info: what it is, what was shared, your own choices, and who is in it. */
export default function RoomSettings({
  room,
  me,
  onPanel,
  onPerson,
  onJump,
}: {
  room: RoomDetails;
  me: string;
  onPanel: (panel: PanelName) => void;
  onPerson: (username: string) => void;
  onJump: (id: string) => void;
}) {
  const leave = useLeaveGroup();
  const { deleteChat } = useListActions();
  const staff = room.role !== 'member';
  const owner = room.role === 'owner';
  const title = titleOf(room);
  const kind = room.visibility === 'private' ? 'Private' : 'Public';

  return (
    <div className="space-y-5">
      <section
        aria-label="About"
        className="flex flex-col items-center text-center"
      >
        <RoomTile room={room} size={104} />
        <h3 dir="auto" className="mt-3 text-2xl font-bold wrap-anywhere">
          {title}
        </h3>
        <p className="text-soft">
          {kind} group, {room.memberCount}{' '}
          {room.memberCount === 1 ? 'member' : 'members'}
        </p>
        {room.description && (
          <p dir="auto" className="mt-2 wrap-anywhere">
            {room.description}
          </p>
        )}
      </section>

      {staff && <Reports room={room.name} onJump={onJump} />}

      <ContentRows room={room} onPanel={onPanel} />
      <ChoiceRows room={room} />
      {staff && <TimerChoice room={room} />}
      <Rows>
        {mayInvite(room) && (
          <Row
            Icon={UserPlus}
            text="Invite people"
            onClick={() => onPanel('people')}
          />
        )}
        {staff && (
          <Row
            Icon={Pencil}
            text="Group settings"
            note="Name, picture, description and who can join"
            onClick={() => onPanel('edit')}
          />
        )}
      </Rows>

      <section aria-label="Members">
        <h3 className="mb-1.5 font-bold">
          {room.members.length}{' '}
          {room.members.length === 1 ? 'member' : 'members'}
        </h3>
        <MemberList
          people={room.members}
          me={me}
          most={SHOWN}
          onPerson={onPerson}
        />
        {room.members.length > SHOWN && (
          <button
            className="button-plain -mx-1 w-full"
            onClick={() => onPanel('people')}
          >
            <UsersRound size={19} aria-hidden="true" /> See all{' '}
            {room.members.length}
          </button>
        )}
      </section>

      <Rows>
        <Row
          Icon={Trash2}
          text="Delete chat for me"
          danger
          leads={false}
          onClick={() => void deleteChat(room)}
        />
        {owner ? (
          <Row
            Icon={UsersRound}
            text="Delete for everyone"
            danger
            leads={false}
            onClick={() => void leave(room)}
          />
        ) : (
          <Row
            Icon={LogOut}
            text="Leave this group"
            danger
            leads={false}
            onClick={() => void leave(room)}
          />
        )}
      </Rows>
      <p className="text-soft text-sm">
        {owner &&
          'To leave instead, make someone else the owner first: choose them in the list of members. '}
        Made on {longDate(room.createdAt)}, for up to {room.capacity} people.
      </p>
    </div>
  );
}

/** Asks first, then leaves a group, or deletes it when it is yours. */
export function useLeaveGroup() {
  const { call } = useChat();
  const { attempt, confirm } = useUi();
  return async (room: RoomDetails | RoomSummary) => {
    const title = titleOf(room);
    if (room.role === 'owner') {
      const yes = await confirm({
        title: `Delete ${title}?`,
        text: 'All its messages, pictures and documents are deleted for everyone. This cannot be undone.',
        action: 'Delete group',
        danger: true,
      });
      if (yes) {
        await attempt(() => call(`/rooms/${room.name}`, { method: 'DELETE' }));
      }
      return;
    }
    const yes = await confirm({
      title: `Leave ${title}?`,
      text:
        room.visibility === 'private'
          ? 'You need a new invitation to come back.'
          : 'You can join again whenever you like.',
      action: 'Leave',
      danger: true,
    });
    if (yes) {
      await attempt(() =>
        call(`/rooms/${room.name}/leave`, { method: 'POST' }),
      );
    }
  };
}

/** For the owner and admins. */
export function EditGroup({ room }: { room: RoomDetails }) {
  const { call } = useChat();
  const { attempt } = useUi();
  const owner = room.role === 'owner';
  const { values, changed, change, done, reset } = useDraft(
    `room ${room.name}`,
    {
      title: titleOf(room),
      description: room.description,
      icon: room.icon,
      adminsOnly: room.adminsOnly,
      visibility: room.visibility,
      capacity: String(room.capacity),
    },
  );
  const { title, description, icon, adminsOnly, visibility, capacity } = values;
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (isBlank(title)) return setError('Give the group a name.');
    setError('');
    setBusy(true);
    const saved = await attempt(
      () =>
        call(`/rooms/${room.name}`, {
          method: 'PATCH',
          body: {
            title: title.trim(),
            description,
            icon,
            adminsOnly,
            // Only the owner may send these.
            ...(owner && { visibility, capacity: Number(capacity) }),
          },
        }),
      'Group saved',
    );
    setBusy(false);
    if (saved) done(values);
  };
  /** At once, without the button. */
  const setPicture = async (picture: Picture | null) => {
    setBusy(true);
    const path = `/rooms/${room.name}/picture`;
    await attempt(
      async () => {
        if (!picture) return call(path, { method: 'DELETE' });
        const form = new FormData();
        form.append('image', picture.blob, 'picture');
        URL.revokeObjectURL(picture.preview);
        await call(path, { method: 'PUT', body: form });
      },
      picture ? 'Picture changed' : 'Picture removed',
    );
    setBusy(false);
  };

  return (
    <div className="space-y-7">
      <form onSubmit={save} noValidate className="space-y-5">
        <div>
          <label className="label" htmlFor="group-title">
            Name
          </label>
          <input
            id="group-title"
            className="field"
            dir="auto"
            maxLength={MAX_TITLE}
            value={title}
            onChange={(event) => change({ title: event.target.value })}
            autoComplete="off"
          />
        </div>
        <GroupPicture
          name={room.name}
          icon={icon}
          picture={room.picture && imageUrl(room.picture)}
          busy={busy}
          onIcon={(next) => change({ icon: next })}
          onPicture={(picture) => void setPicture(picture)}
          onProblem={setError}
        />
        <div>
          <label className="label" htmlFor="group-about">
            What is it about?
          </label>
          <textarea
            id="group-about"
            className="field"
            dir="auto"
            rows={2}
            maxLength={200}
            value={description}
            onChange={(event) => change({ description: event.target.value })}
          />
        </div>
        <Rows>
          <Switch
            Icon={Megaphone}
            text="Only admins can write"
            on={adminsOnly}
            onChange={(next) => change({ adminsOnly: next })}
          />
        </Rows>
        {owner && (
          <>
            <VisibilityPicker
              value={visibility}
              onChange={(next) => change({ visibility: next })}
            />
            <CapacityField
              value={capacity}
              onChange={(next) => change({ capacity: next })}
            />
          </>
        )}
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <SaveBar text="Save" changed={changed} busy={busy} onUndo={reset} />
      </form>
      <Bans room={room.name} />
    </div>
  );
}

function Bans({ room }: { room: string }) {
  const { call } = useChat();
  const { attempt } = useUi();
  const { data, reload } = useLoad<User[]>(`/rooms/${room}/bans`, {
    events: ['member:left'],
  });
  if (!data?.length) return null;
  return (
    <section>
      <h3 className="mb-2 text-lg font-bold">Banned people</h3>
      <ul>
        {data.map((user) => (
          <li
            key={user.username}
            className="flex items-center justify-between gap-2 py-1"
          >
            <span className="truncate">{user.name}</span>
            <button
              className="button-quiet px-3 text-sm"
              aria-label={`Allow ${user.name} again`}
              onClick={async () => {
                const done = await attempt(
                  () =>
                    call(
                      `/rooms/${room}/bans/${encodeURIComponent(user.username)}`,
                      { method: 'DELETE' },
                    ),
                  `${user.name} may come back`,
                );
                if (done) reload();
              }}
            >
              Allow again
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
