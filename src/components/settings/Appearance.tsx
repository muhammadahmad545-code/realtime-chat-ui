import { Moon, Sun, SunMoon } from 'lucide-react';
import {
  BACKDROPS,
  COLOURS,
  SIZES,
  useLook,
  type Theme,
} from '../../lib/theme';
import Choices, { backdropSample, colourSample } from '../Choices';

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
        sample={colourSample}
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
        sample={backdropSample}
        onChoose={(backdrop) => change({ backdrop })}
      />
    </div>
  );
}
