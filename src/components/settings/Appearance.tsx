import { Moon, Sun, SunMoon, type LucideIcon } from 'lucide-react';
import {
  BACKDROPS,
  COLOURS,
  useLook,
  type Backdrop,
  type Colour,
  type Theme,
} from '../../lib/theme';

const THEMES: [Theme, string, LucideIcon][] = [
  ['system', 'Like my device', SunMoon],
  ['light', 'Light', Sun],
  ['dark', 'Dark', Moon],
];

const CHOICE =
  'border-line relative has-checked:border-brand has-checked:bg-tint/50 has-focus-visible:ring-brand flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border-2 px-4 py-2 font-semibold has-focus-visible:ring-2';

export default function Appearance() {
  const [look, change] = useLook();
  return (
    <div className="space-y-5">
      <fieldset className="flex flex-wrap gap-2">
        <legend className="label">Light or dark</legend>
        {THEMES.map(([value, text, Icon]) => (
          <label key={value} className={CHOICE}>
            <input
              type="radio"
              name="theme"
              className="sr-only"
              checked={look.theme === value}
              onChange={() => change({ theme: value })}
            />
            <Icon size={18} aria-hidden="true" />
            {text}
          </label>
        ))}
      </fieldset>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="label">Colour</legend>
        {(Object.keys(COLOURS) as Colour[]).map((value) => (
          <label key={value} className={CHOICE}>
            <input
              type="radio"
              name="colour"
              className="sr-only"
              checked={look.colour === value}
              onChange={() => change({ colour: value })}
            />
            <span
              aria-hidden="true"
              data-colour={value}
              className="bg-mine size-5 rounded-full"
            />
            {COLOURS[value]}
          </label>
        ))}
      </fieldset>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="label">Background of your chats</legend>
        {(Object.keys(BACKDROPS) as Backdrop[]).map((value) => (
          <label key={value} className={`${CHOICE} pl-2`}>
            <input
              type="radio"
              name="backdrop"
              className="sr-only"
              checked={look.backdrop === value}
              onChange={() => change({ backdrop: value })}
            />
            <span
              aria-hidden="true"
              data-backdrop={value}
              className="border-line rounded-lg border"
            >
              <span className="backdrop block h-9 w-14 rounded-lg" />
            </span>
            {BACKDROPS[value]}
          </label>
        ))}
      </fieldset>
    </div>
  );
}
