import { Moon, MoonStar, RotateCcw, Sun, SunMoon } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import {
  choiceOf,
  choose,
  forget,
  useChoice,
  useIsChanged,
  type Choice,
  type Chosen,
} from '../../lib/choices';
import {
  BACKDROPS,
  CLOCKS,
  COLOURS,
  LETTERS,
  SHAPES,
  SIZES,
  SPACES,
  THEMES,
} from '../../lib/theme';
import { useUi } from '../../lib/ui';
import Choices, { backdropSample, colourSample } from '../Choices';
import LookPreview from './LookPreview';
import { ChoiceSlider, ChoiceSwitch, Section } from './Parts';
import PhotoBackdrop from './PhotoBackdrop';

const THEME_ICONS = {
  system: SunMoon,
  light: Sun,
  dark: Moon,
  black: MoonStar,
};
const LETTER = {
  tiny: 12,
  small: 14,
  normal: 17,
  bigger: 18.5,
  large: 20,
  larger: 23,
  huge: 26,
  most: 30,
};
const ALL: Choice[] = [
  'theme',
  'colour',
  'hue',
  'backdrop',
  'clear',
  'size',
  'letters',
  'shape',
  'space',
  'movement',
  'clock',
];

const letterSample = (style: CSSProperties) => (
  <span aria-hidden="true" className="leading-none font-bold" style={style}>
    Aa
  </span>
);
const shapeSample = (value: string) => (
  <span
    aria-hidden="true"
    data-shape={value}
    className="bubble bubble-mine h-6 w-10 rounded-br-(--corner-end)"
  />
);

/** One of the choices that are kept on this device, as a row of samples. */
function Pick<Name extends Choice>({
  name,
  legend,
  names,
  sample = () => null,
}: {
  name: Name;
  legend: string;
  names: Partial<Record<Chosen<Name> & string, string>>;
  sample?: (value: Chosen<Name> & string) => ReactNode;
}) {
  const [chosen, setChosen] = useChoice(name);
  return (
    <Choices
      legend={legend}
      name={name}
      names={names as Record<Chosen<Name> & string, string>}
      chosen={chosen as Chosen<Name> & string}
      sample={sample}
      onChoose={setChosen}
    />
  );
}

export default function Appearance() {
  const [colour] = useChoice('colour');
  return (
    <>
      <LookPreview />
      <Section title="Colours">
        <Pick
          name="theme"
          legend="Light or dark"
          names={THEMES}
          sample={(value) => {
            const Icon = THEME_ICONS[value];
            return <Icon size={18} aria-hidden="true" />;
          }}
        />
        <Pick
          name="colour"
          legend="Colour"
          names={{ ...COLOURS, own: 'My own colour' }}
          sample={colourSample}
        />
        {colour === 'own' && (
          <ChoiceSlider
            name="hue"
            title="Mix your own colour"
            least={0}
            most={360}
            className="slider-hue"
            say={(hue) => HUES[Math.round(hue / 30) % 12]!}
          />
        )}
      </Section>
      <Section title="Text">
        <Pick
          name="size"
          legend="Text size"
          names={SIZES}
          sample={(value) => letterSample({ fontSize: LETTER[value] })}
        />
        <Pick
          name="letters"
          legend="Font"
          names={LETTERS}
          sample={(value) => (
            <span data-letters={value}>
              {letterSample({ fontFamily: 'var(--letters)' })}
            </span>
          )}
        />
        <Pick name="clock" legend="How the time is shown" names={CLOCKS} />
      </Section>
      <Section title="Your chats">
        <Pick
          name="backdrop"
          legend="Background of your chats"
          names={BACKDROPS}
          sample={backdropSample}
        />
        <PhotoBackdrop />
        <Pick
          name="shape"
          legend="Shape of messages"
          names={SHAPES}
          sample={shapeSample}
        />
        <Pick
          name="space"
          legend="Space between messages and chats"
          names={SPACES}
        />
      </Section>
      <Section title="More">
        <ChoiceSwitch
          name="movement"
          title="Animations"
          text="Menus and windows slide or fade in when they open. Turn this off to open them without any effect."
        />
        <StartAgain />
      </Section>
    </>
  );
}

/** What the slider for a colour says, every 30 degrees. */
const HUES = [
  'Pink',
  'Red',
  'Orange',
  'Gold',
  'Lime',
  'Green',
  'Mint',
  'Turquoise',
  'Sky blue',
  'Blue',
  'Violet',
  'Magenta',
];

function StartAgain() {
  const { toast } = useUi();
  const changed = useIsChanged(ALL);
  const again = () => {
    const before = ALL.map((name) => [name, choiceOf(name)] as const);
    forget(ALL);
    toast('Everything looks as usual again', false, {
      text: 'Undo',
      isUndo: true,
      act: () => before.forEach(([name, value]) => choose(name, value)),
    });
  };
  return (
    <button className="button-quiet" disabled={!changed} onClick={again}>
      <RotateCcw size={18} aria-hidden="true" /> Set all back to usual
    </button>
  );
}
