const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent);
const CTRL = isMac ? '⌘' : 'Ctrl';
const ALT = isMac ? '⌥' : 'Alt';

const KEYS: [string, string[][]][] = [
  [
    'Anywhere',
    [
      ['Search all your chats', CTRL, 'K'],
      ['Next chat on the list', ALT, '↓'],
      ['Chat before it', ALT, '↑'],
      ['Close what is open', 'Esc'],
      ['Show this list', CTRL, '/'],
    ],
  ],
  [
    'While you write',
    [
      ['Send', 'Enter'],
      ['New line', 'Shift', 'Enter'],
      ['Edit your last message', '↑'],
      ['Bold', CTRL, 'B'],
      ['Italic', CTRL, 'I'],
    ],
  ],
  [
    'Looking at a picture',
    [
      ['Next picture', '→'],
      ['Picture before', '←'],
    ],
  ],
];

/** Everything that can be done faster with a keyboard. */
export default function Shortcuts() {
  return (
    <div className="space-y-5">
      {KEYS.map(([title, keys]) => (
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
