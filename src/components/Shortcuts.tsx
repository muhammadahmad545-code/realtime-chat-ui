import { useChoice } from '../lib/choices';
import { ALT, CTRL } from '../lib/keys';

const keysFor = (enterSends: boolean): [string, string[][]][] => [
  [
    'Anywhere',
    [
      ['Search all your chats', CTRL, 'K'],
      ['Next chat', ALT, '↓'],
      ['Previous chat', ALT, '↑'],
      ['Close what is open', 'Esc'],
      ['Undo, while “Undo” is on the screen', CTRL, 'Z'],
      ['Show this list', CTRL, '/'],
    ],
  ],
  [
    'While you write',
    [
      ['Send', ...(enterSends ? [] : [CTRL]), 'Enter'],
      ['New line', ...(enterSends ? ['Shift'] : []), 'Enter'],
      ['Edit your last message', '↑'],
      ['Bold', CTRL, 'B'],
      ['Italic', CTRL, 'I'],
    ],
  ],
  [
    'Looking at a picture',
    [
      ['Next picture', '→'],
      ['Previous picture', '←'],
    ],
  ],
];

/** Everything that can be done faster with a keyboard. */
export default function Shortcuts() {
  const [enterSends] = useChoice('enterSends');
  return (
    <div className="space-y-5">
      {keysFor(enterSends).map(([title, keys]) => (
        <section key={title} aria-label={title}>
          <h3 className="mb-1 font-bold">{title}</h3>
          <dl>
            {keys.map(([what, ...press]) => (
              <div
                key={what}
                className="flex min-h-9 items-center justify-between gap-4"
              >
                <dt>{what}</dt>
                <dd className="flex shrink-0 gap-1">
                  {press.map((key) => (
                    <kbd
                      key={key}
                      className="bg-field border-line min-w-7 rounded-md border px-1.5 text-center font-sans text-sm leading-7 font-semibold"
                    >
                      {key}
                    </kbd>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
