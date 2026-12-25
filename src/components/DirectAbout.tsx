import { Ban, EyeOff, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useChat } from '../lib/chat';
import { longDate } from '../lib/dates';
import { useBlock } from '../lib/direct';
import { GONE } from '../lib/messages';
import type { Contact, RoomDetails, User } from '../lib/types';
import { useUi } from '../lib/ui';
import { useListActions } from '../lib/useListActions';
import { useLoad } from '../lib/useLoad';
import Avatar from './Avatar';
import { ChoiceRows, ContentRows, Row, Rows } from './ChatRows';
import GroupsInCommon from './GroupsInCommon';
import type { PanelName } from './RoomPanel';
import TimerChoice from './TimerChoice';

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
  const { call } = useChat();
  const { attempt } = useUi();
  const navigate = useNavigate();
  const block = useBlock();
  const { deleteChat } = useListActions();
  const gone = person.username === GONE;
  const { data: profile } = useLoad<Contact>(
    gone ? null : `/users/${encodeURIComponent(person.username)}`,
    { events: ['profile'] },
  );
  const online = room.members.some(
    (m) => m.user.username === person.username && m.online,
  );

  const hide = async () => {
    const hidden = await attempt(
      () => call(`/direct/${room.name}/hide`, { method: 'POST' }),
      'Hidden until one of you writes again',
    );
    if (hidden) navigate('/');
  };

  return (
    <div className="space-y-5">
      <section
        aria-label="About"
        className="flex flex-col items-center text-center"
      >
        <Avatar user={person} size={104} online={online} />
        <h3 className="mt-3 text-2xl font-bold wrap-anywhere">{person.name}</h3>
        {!gone && <p className="text-soft wrap-anywhere">@{person.username}</p>}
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
      </section>
      <ContentRows room={room} onPanel={onPanel} />
      <ChoiceRows room={room} />
      {!gone && !room.blocked && <TimerChoice room={room} />}
      {!!profile?.groups.length && <GroupsInCommon groups={profile.groups} />}
      <Rows>
        <Row
          Icon={EyeOff}
          text="Hide this conversation"
          leads={false}
          onClick={() => void hide()}
        />
        <Row
          Icon={Trash2}
          text="Delete chat for me"
          danger
          leads={false}
          onClick={() => void deleteChat(room)}
        />
        {!gone && (
          <Row
            Icon={Ban}
            text={`${room.blocked ? 'Unblock' : 'Block'} ${person.name}`}
            danger={!room.blocked}
            leads={false}
            onClick={() => void block(person, !room.blocked)}
          />
        )}
      </Rows>
    </div>
  );
}
