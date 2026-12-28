import { isDirect } from '../lib/messages';
import type { RoomDetails, RoomSummary } from '../lib/types';
import ChatPicture from './ChatPicture';

/** The picture of a chat that may still be loading. */
export default function RoomFace({
  name,
  room,
  size,
}: {
  name: string;
  room?: RoomDetails | RoomSummary;
  size: number;
}) {
  if (isDirect(name) && !room?.person) {
    return (
      <span
        className="bg-field shrink-0 rounded-full"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <ChatPicture room={room ?? { name, icon: '', person: null }} size={size} />
  );
}
