import { Moon, Sun, SunMoon } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  BACKDROPS,
  COLOURS,
  SIZES,
  useLook,
  type Theme,
} from '../../lib/theme';

/** One of a few looks, each shown with a sample of itself. */
function Choices<T extends string>({
  legend,
  name,
  names,
  chosen,
  sample,
  onChoose,
}: {
  legend: string;
  name: string;
  names: Record<T, string>;
  chosen: T;
  sample: (value: T) => ReactNode;
  onChoose: (value: T) => void;
}) {
  return (
    <fieldset className="flex flex-wrap gap-2">
      <legend className="label">{legend}</legend>
      {(Object.keys(names) as T[]).map((value) => (
        <label
          key={value}
          className="border-line hover:border-soft/60 has-checked:border-brand has-checked:bg-tint/50 has-focus-visible:ring-brand relative flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border-2 px-3.5 py-2 font-semibold transition-colors has-focus-visible:ring-2"
        >
          <input
            type="radio"
            name={name}
            className="sr-only"
            checked={chosen === value}
            onChange={() => onChoose(value)}
          />
          {sample(value)}
          <span>{names[value]}</span>
        </label>
      ))}
    </fieldset>
  );
}

const THEMES: Record<Theme, string> = {
  system: 'Like my device',
  light: 'Light',
  dark: 'Dark',
};
const THEME_ICONS = { system: SunMoon, light: Sun, dark: Moon };
const LETTER = { small: 14, normal: 17, large: 20, larger: 24 };

export default function Appearance() {
  const [look, change] = useLook();
  return (
    <div className="space-y-7">
      <Choices
        legend="Light or dark"
        name="theme"
        names={THEMES}
        chosen={look.theme}
        sample={(value) => {
          const Icon = THEME_ICONS[value];
          return <Icon size={18} aria-hidden="true" />;
        }}
        onChoose={(theme) => change({ theme })}
      />
      <Choices
        legend="Colour"
        name="colour"
        names={COLOURS}
        chosen={look.colour}
        sample={(value) => (
          <span
            aria-hidden="true"
            data-colour={value}
            className="bg-mine size-5 rounded-full"
          />
        )}
        onChoose={(colour) => change({ colour })}
      />
      <Choices
        legend="Text size"
        name="size"
        names={SIZES}
        chosen={look.size}
        sample={(value) => (
          <span
            aria-hidden="true"
            className="font-display leading-none font-bold"
            style={{ fontSize: LETTER[value] }}
          >
            A
          </span>
        )}
        onChoose={(size) => change({ size })}
      />
      <Choices
        legend="Background of your chats"
        name="backdrop"
        names={BACKDROPS}
        chosen={look.backdrop}
        sample={(value) => (
          <span
            aria-hidden="true"
            data-backdrop={value}
            className="border-line bg-canvas rounded-lg border"
          >
            <span className="backdrop block h-9 w-14 rounded-lg" />
          </span>
        )}
        onChoose={(backdrop) => change({ backdrop })}
      />
    </div>
  );
}
