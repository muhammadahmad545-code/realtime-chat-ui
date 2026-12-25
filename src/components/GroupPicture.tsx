import { useId } from 'react';
import { preparePicture } from '../lib/picture';
import type { Picture } from '../lib/types';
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

/** How a group looks in the list: a picture of your own, or an emoji. */
export default function GroupPicture({
  name,
  icon,
  picture,
  busy,
  onIcon,
  onPicture,
  onProblem,
}: {
  /** Decides the colour behind the emoji. */
  name: string;
  icon: string;
  /** Address of the picture, on this device or on the server. */
  picture: string | null;
  busy?: boolean;
  onIcon: (icon: string) => void;
  /** Null takes it away. */
  onPicture: (picture: Picture | null) => void;
  onProblem: (problem: string) => void;
}) {
  const id = useId();
  const choices = ['', ...ICONS];
  if (!choices.includes(icon)) choices.push(icon);
  const choose = async (file: File) => {
    try {
      onPicture(await preparePicture(file, { square: 256 }));
      onProblem('');
    } catch (problem) {
      onProblem((problem as Error).message);
    }
  };
  return (
    <fieldset>
      <legend className="label">Picture</legend>
      <div className="flex flex-wrap items-center gap-3">
        {picture ? (
          <img
            src={picture}
            alt="Picture of the group"
            className="bg-field size-16 rounded-2xl object-cover"
          />
        ) : (
          <RoomTile room={{ name, icon }} size={64} />
        )}
        <label className="button-quiet focus-within:outline-brand relative cursor-pointer focus-within:outline-2">
          {picture ? 'Change picture' : 'Choose a picture'}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void choose(file);
            }}
          />
        </label>
        {picture && (
          <button
            type="button"
            className="button-plain"
            disabled={busy}
            onClick={() => onPicture(null)}
          >
            Remove
          </button>
        )}
      </div>
      {!picture && (
        <div
          role="radiogroup"
          aria-label="Or an emoji"
          className="mt-3 flex flex-wrap gap-1.5"
        >
          {choices.map((choice) => (
            <label
              key={choice || 'none'}
              className="has-checked:outline-brand has-focus-visible:ring-brand relative cursor-pointer rounded-xl outline-2 outline-offset-1 outline-transparent has-focus-visible:ring-4"
            >
              <input
                type="radio"
                name={id}
                className="sr-only"
                checked={choice === icon}
                onChange={() => onIcon(choice)}
                aria-label={choice || 'No emoji'}
              />
              <RoomTile room={{ name, icon: choice }} size={38} />
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}
