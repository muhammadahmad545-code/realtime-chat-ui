import { UsersRound } from 'lucide-react';
import { useState } from 'react';
import { imageUrl } from '../lib/api';
import { coloursOf } from '../lib/colours';

/** The picture of a group, or its own colour with an emoji or a sign for people. */
export default function RoomTile({
  room,
  size = 44,
}: {
  room: { name: string; icon: string; picture?: string | null };
  size?: number;
}) {
  const [broken, setBroken] = useState('');
  const [background, color] = coloursOf(room.name);
  const shape = { width: size, height: size, borderRadius: size * 0.3 };
  if (room.picture && room.picture !== broken) {
    return (
      <img
        src={imageUrl(room.picture)}
        alt=""
        style={shape}
        className="bg-field shrink-0 object-cover"
        onError={() => setBroken(room.picture!)}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="face font-display grid shrink-0 place-items-center font-bold select-none"
      style={{
        ...shape,
        backgroundColor: background,
        color,
        fontSize: size * 0.5,
      }}
    >
      {room.icon || <UsersRound size={size * 0.5} />}
    </span>
  );
}
