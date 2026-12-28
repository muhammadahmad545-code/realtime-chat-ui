import type { ComponentProps } from 'react';
import type { User } from '../lib/types';
import Avatar from './Avatar';
import RoomTile from './RoomTile';
import StatusAvatar from './StatusAvatar';

/** What a chat looks like in a list: the other person, or the group. */
export default function ChatPicture({
  room,
  size,
  status,
}: {
  room: ComponentProps<typeof RoomTile>['room'] & { person: User | null };
  size: number;
  /** With a ring around someone who shows a status. */
  status?: boolean;
}) {
  const Person = status ? StatusAvatar : Avatar;
  return room.person ? (
    <Person user={room.person} size={size} />
  ) : (
    <RoomTile room={room} size={size} />
  );
}
