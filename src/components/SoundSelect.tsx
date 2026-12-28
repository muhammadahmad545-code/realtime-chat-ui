import { Volume2 } from 'lucide-react';
import { useId } from 'react';

/** A list of sounds. You hear the one you choose, and can hear it again. */
export default function SoundSelect<T extends string>({
  label,
  names,
  chosen,
  onChoose,
  onHear,
}: {
  label: string;
  names: Record<T, string>;
  chosen: T;
  onChoose: (value: T) => void;
  onHear: (value: T) => void;
}) {
  const id = useId();
  return (
    <div className="max-w-md">
      <label htmlFor={id} className="label">
        {label}
      </label>
      <div className="flex gap-2">
        <select
          id={id}
          className="field"
          value={chosen}
          onChange={({ target }) => {
            const next = target.value as T;
            onChoose(next);
            onHear(next);
          }}
        >
          {(Object.keys(names) as T[]).map((value) => (
            <option key={value} value={value}>
              {names[value]}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="icon-button"
          aria-label="Play this sound"
          onClick={() => onHear(chosen)}
        >
          <Volume2 size={20} />
        </button>
      </div>
    </div>
  );
}
