import {
  Flag,
  LogOut,
  Pencil,
  Trash2,
  UserPlus,
  UsersRound,
} from 'lucide-react';
import { longDate } from '../lib/dates';
import { mayInvite, membersText, titleOf } from '../lib/messages';
import type { PanelName, RoomDetails } from '../lib/types';
import { useLeaveGroup } from '../lib/useLeaveGroup';
import { useListActions } from '../lib/useListActions';
import { ChoiceRows, ContentRows, Row, Rows } from './ChatRows';
import MemberList from './MemberList';
import Reports from './Reports';
import RoomTile from './RoomTile';
import TimerChoice from './TimerChoice';
import { useReport } from './useReport';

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
  const report = useReport();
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
          {kind} group, {membersText(room.members.length)}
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
        <h3 className="mb-1.5 font-bold">{membersText(room.members.length)}</h3>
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
        {/* The owner tools only list public groups. */}
        {report.possible &&
          !owner &&
          (!report.isOwner || kind === 'Public') && (
            <Row
              Icon={Flag}
              text={report.textFor('this group')}
              danger={!report.isOwner}
              leads={report.isOwner}
              onClick={() =>
                report.start({ kind: 'group', id: room.name, name: title })
              }
            />
          )}
      </Rows>
      <p className="text-soft text-sm">
        {owner &&
          'Do you only want to leave? First choose another member and make them the owner. '}
        Made on {longDate(room.createdAt)}, for up to {room.capacity} people.
      </p>
      {report.dialog}
    </div>
  );
}
