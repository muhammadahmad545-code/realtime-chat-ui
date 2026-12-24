import { coloursOf } from '../lib/colours';

/** A room's own colour with its emoji, or a # when it has none. */
export default function RoomTile({
  room,
  size = 44,
}: {
  room: { name: string; icon: string };
  size?: number;
}) {
  const [background, color] = coloursOf(room.name);
  return (
    <span
      aria-hidden="true"
      className="font-display grid shrink-0 place-items-center font-bold select-none"
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.3,
        background,
        color,
        fontSize: size * 0.5,
      }}
    >
      {room.icon || '#'}
    </span>
  );
}
