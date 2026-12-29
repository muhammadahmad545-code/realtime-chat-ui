import { Ban, Flag, Trash2 } from 'lucide-react';
import { CALL_KINDS, canCallIn } from '../lib/callKinds';
import { useCalls } from '../lib/calls';
import { useChat } from '../lib/chat';
import { lastSeen, longDate } from '../lib/dates';
import { useBlock } from '../lib/direct';
import { GONE, isOwnNotes } from '../lib/messages';
import type { Contact, RoomDetails, User } from '../lib/types';
import type { PanelName } from '../lib/types';
import { useListActions } from '../lib/useListActions';
import { useLoad } from '../lib/useLoad';
import { useMinute } from '../lib/useMinute';
import { ChoiceRows, ContentRows, Row, Rows } from './ChatRows';
import GroupsInCommon from './GroupsInCommon';
import PersonPicture from './PersonPicture';
import TimerChoice from './TimerChoice';
import { useReport } from './useReport';

/** Contact info: who you are writing with, and everything about this conversation. */
export default function DirectAbout({
  room,
  person,
  onPanel,
}: {
  room: RoomDetails;
  person: User;
  onPanel: (panel: PanelName) => void;
}) {
  const { me } = useChat();
  const mine = isOwnNotes(room, me.username);
  const { engine } = useCalls();
  useMinute();
  const block = useBlock();
  const { deleteChat } = useListActions();
  const report = useReport();
  const gone = person.username === GONE;
  const { data: profile } = useLoad<Contact>(
    gone ? null : `/users/${encodeURIComponent(person.username)}`,
    { events: ['profile'] },
  );
  const online = room.members.some(
    (m) => m.user.username === person.username && m.online,
  );

  return (
    <div className="space-y-5">
      <section
        aria-label="About"
        className="flex flex-col items-center text-center"
      >
        <PersonPicture
          user={person}
          size={104}
          online={mine ? undefined : online}
        />
        <h3 className="mt-3 text-2xl font-bold wrap-anywhere">{person.name}</h3>
        {!gone && <p className="text-soft wrap-anywhere">@{person.username}</p>}
        {!mine && (online || room.lastSeen) && (
          <p className="text-soft text-sm">
            {online ? 'Online' : lastSeen(room.lastSeen!)}
          </p>
        )}
        {person.status && (
          <p dir="auto" className="mt-2 font-medium wrap-anywhere">
            {person.status}
          </p>
        )}
        {profile?.bio && (
          <p dir="auto" className="mt-2 wrap-anywhere whitespace-pre-wrap">
            {profile.bio}
          </p>
        )}
        {profile && (
          <p className="text-soft mt-2 text-sm">
            Here since {longDate(profile.since)}
          </p>
        )}
        {canCallIn(room, me.username) && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {CALL_KINDS.map(([Icon, text, video]) => (
              <button
                key={text}
                className="button-quiet"
                onClick={() => void engine.start(room.name, person, video)}
              >
                <Icon size={18} aria-hidden="true" />
                {text}
              </button>
            ))}
          </div>
        )}
      </section>
      <ContentRows room={room} onPanel={onPanel} />
      <ChoiceRows room={room} />
      {!gone && !room.blocked && <TimerChoice room={room} />}
      {!!profile?.groups.length && <GroupsInCommon groups={profile.groups} />}
      <Rows>
        <Row
          Icon={Trash2}
          text="Delete chat for me"
          danger
          leads={false}
          onClick={() => void deleteChat(room)}
        />
        {!gone && !mine && (
          <Row
            Icon={Ban}
            text={`${room.blocked ? 'Unblock' : 'Block'} ${person.name}`}
            danger={!room.blocked}
            leads={false}
            onClick={() => void block(person, !room.blocked)}
          />
        )}
        {!gone && !mine && report.possible && (
          <Row
            Icon={Flag}
            text={report.textFor(person.name)}
            danger={!report.isOwner}
            leads={report.isOwner}
            onClick={() =>
              report.start({
                kind: 'person',
                id: person.username,
                name: person.name,
              })
            }
          />
        )}
      </Rows>
      {report.dialog}
    </div>
  );
}
