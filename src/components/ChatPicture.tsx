import type { ComponentProps } from 'react';
import type { User } from '../lib/types';
import Avatar from './Avatar';
import RoomTile from './RoomTile';

/** What a chat looks like in a list: the other person, or the group. */
export default function ChatPicture({
  room,
  size,
}: {
  room: ComponentProps<typeof RoomTile>['room'] & { person: User | null };
  size: number;
}) {
  return room.person ? (
    <Avatar user={room.person} size={size} />
  ) : (
    <RoomTile room={room} size={size} />
  );
}
