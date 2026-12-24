import { useId } from 'react';
import RoomTile from './RoomTile';

const ICONS = [
  '👋',
  '☕',
  '🎬',
  '🎵',
  '📚',
  '💻',
  '🎮',
  '🏏',
  '⚽',
  '🍜',
  '✈️',
  '🌱',
];

/** A few emoji for a room, and "#" for none. */
export default function IconPicker({
  name,
  value,
  onChange,
}: {
  name: string;
  value: string;
  onChange: (icon: string) => void;
}) {
  const id = useId();
  const choices = ['', ...ICONS];
  if (!choices.includes(value)) choices.push(value);
  return (
    <fieldset>
      <legend className="label">Emoji</legend>
      <div className="flex flex-wrap gap-1.5">
        {choices.map((icon) => (
          <label
            key={icon || 'none'}
            className="relative has-checked:outline-brand has-focus-visible:ring-brand cursor-pointer rounded-xl outline-2 outline-offset-1 outline-transparent has-focus-visible:ring-4"
          >
            <input
              type="radio"
              name={id}
              className="sr-only"
              checked={icon === value}
              onChange={() => onChange(icon)}
              aria-label={icon || 'No emoji'}
            />
            <RoomTile room={{ name: name || 'room', icon }} size={40} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
