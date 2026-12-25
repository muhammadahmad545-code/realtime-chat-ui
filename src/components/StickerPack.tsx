import { useId, type ReactNode } from 'react';

/**
 * Our own stickers: speech bubbles with a face, and a few friends. They are part of the
 * website, so a message only needs the name. The server knows the same names, see
 * `src/stickers/pack.ts` there.
 */

const INK = '#2a1c17';
const YELLOW = '#ffc53d';
const TEAL = '#3fb5ab';
const BLUE = '#79b8f2';
const PINK = '#f79ab8';
const GREEN = '#8ccf7e';
const VIOLET = '#b59aec';
const RED = '#f0705a';
const TEAR = '#4aa3ea';

const line = {
  fill: 'none',
  stroke: INK,
  strokeWidth: 6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

function Bubble({ fill, children }: { fill: string; children: ReactNode }) {
  return (
    <>
      <path
        d="M100 26c46 0 76 26 76 62s-30 62-76 62c-9 0-18-1-26-3-11 10-24 16-38 17 7-8 11-17 12-26C32 127 24 109 24 88c0-36 30-62 76-62Z"
        fill={fill}
      />
      <path
        d="M46 66c9-14 24-22 42-24"
        {...line}
        stroke="#fff"
        strokeWidth={8}
        opacity={0.5}
      />
      {children}
    </>
  );
}

const Dots = () => (
  <>
    <circle cx="76" cy="84" r="9" fill={INK} />
    <circle cx="126" cy="84" r="9" fill={INK} />
    <circle cx="79" cy="81" r="3" fill="#fff" />
    <circle cx="129" cy="81" r="3" fill="#fff" />
  </>
);
/** Shut because of a big smile. */
const Glad = () => <path d="M64 88q12-15 24 0M114 88q12-15 24 0" {...line} />;
const Shut = () => <path d="M64 82q12 12 24 0M114 82q12 12 24 0" {...line} />;
const Cheeks = () => (
  <g fill="#f0705a" opacity={0.45}>
    <ellipse cx="58" cy="103" rx="10" ry="6" />
    <ellipse cx="144" cy="103" rx="10" ry="6" />
  </g>
);
const Smile = () => <path d="M82 102q19 18 38 0" {...line} />;
const Sad = () => <path d="M84 116q17-16 34 0" {...line} />;
const Laugh = () => (
  <>
    <path d="M74 100h54q-3 32-27 32t-27-32Z" fill={INK} />
    <path d="M86 125q15-13 30 0-7 7-15 7t-15-7Z" fill="#f0705a" />
  </>
);

const Heart = ({ at, size = 1 }: { at: [number, number]; size?: number }) => (
  <path
    transform={`translate(${at[0]} ${at[1]}) scale(${size})`}
    d="M0-6C-4-18-22-16-20-2-18 9 0 18 0 18S18 9 20-2C22-16 4-18 0-6Z"
    fill="#e5383b"
  />
);
const Star = ({ at, size = 1 }: { at: [number, number]; size?: number }) => (
  <path
    transform={`translate(${at[0]} ${at[1]}) scale(${size})`}
    d="M0-12 3.5-4.5 12-3.5 5.8 2.4 7.4 11 0 6.8-7.4 11-5.8 2.4-12-3.5-3.5-4.5Z"
    fill="#ffc53d"
  />
);
const Drop = ({ at, size = 1 }: { at: [number, number]; size?: number }) => (
  <path
    transform={`translate(${at[0]} ${at[1]}) scale(${size})`}
    d="M0-14C6-4 9 0 9 6A9 9 0 0 1-9 6C-9 0-6-4 0-14Z"
    fill={TEAR}
  />
);
const Paper = () => (
  <g>
    {(
      [
        [30, 30, RED, 20],
        [52, 14, TEAL, -30],
        [150, 16, VIOLET, 30],
        [176, 36, YELLOW, -15],
        [186, 74, RED, 40],
        [14, 66, BLUE, 10],
        [16, 104, GREEN, 50],
        [186, 116, BLUE, -40],
      ] as const
    ).map(([x, y, fill, turn]) => (
      <rect
        key={`${x}-${y}`}
        x={-4}
        y={-7}
        width="8"
        height="14"
        rx="2"
        fill={fill}
        transform={`translate(${x} ${y}) rotate(${turn})`}
      />
    ))}
  </g>
);
const Zs = () => (
  <g fontFamily="var(--font-display)" fontWeight="800" fill={INK}>
    <text x="146" y="52" fontSize="26">
      z
    </text>
    <text x="162" y="34" fontSize="32">
      Z
    </text>
  </g>
);
const Moon = () => (
  <path
    d="M118 18a70 70 0 1 0 52 98A58 58 0 0 1 118 18Z"
    fill={YELLOW}
    transform="translate(-6 0)"
  />
);

/** Name, words under the drawing, and the drawing. */
const STICKERS: Record<string, [string, string, ReactNode]> = {
  hello: [
    'Hello',
    'Hello!',
    <Bubble key="" fill={YELLOW}>
      <Glad />
      <Cheeks />
      <Laugh />
      <path
        d="M170 104q16-8 14-34"
        {...line}
        stroke="#e0a11b"
        strokeWidth={14}
      />
      <circle cx="183" cy="60" r="13" fill="#e0a11b" />
      <path
        d="M160 40l-6-10M196 34l6-10M179 32v-14"
        {...line}
        strokeWidth={5}
      />
    </Bubble>,
  ],
  'thumbs-up': [
    'Thumbs up',
    'Okay!',
    <Bubble key="" fill={TEAL}>
      <Dots />
      <Smile />
      <g fill={YELLOW} stroke={INK} strokeWidth="5" strokeLinejoin="round">
        <path d="M142 112c10-6 14-18 14-32 0-9 16-9 17 4 0 8-2 14-4 20h16c10 0 12 8 9 14 3 5 2 11-2 14 1 6-2 11-7 13 0 6-4 9-10 9h-20c-6 0-9-3-13-5Z" />
      </g>
    </Bubble>,
  ],
  love: [
    'Love',
    'Love it',
    <Bubble key="" fill={PINK}>
      <Heart at={[74, 84]} />
      <Heart at={[128, 84]} />
      <path d="M82 110q19 20 38 0" {...line} />
      <Heart at={[172, 34]} size={0.8} />
      <Heart at={[24, 44]} size={0.6} />
    </Bubble>,
  ],
  laughing: [
    'Laughing',
    'Ha ha ha!',
    <Bubble key="" fill={YELLOW}>
      <path d="M64 78l22 9-22 9M138 78l-22 9 22 9" {...line} />
      <Laugh />
      <Drop at={[50, 106]} size={1.1} />
      <Drop at={[152, 106]} size={1.1} />
    </Bubble>,
  ],
  'thank-you': [
    'Thank you',
    'Thank you',
    <Bubble key="" fill={VIOLET}>
      <Glad />
      <Cheeks />
      <Smile />
      <path d="M160 152c-2-20 0-32 8-46" {...line} stroke="#3d8b45" />
      {[0, 72, 144, 216, 288].map((turn) => (
        <circle
          key={turn}
          cx="170"
          cy="83"
          r="9"
          fill="#fff"
          stroke="#f3a7bd"
          strokeWidth="3"
          transform={`rotate(${turn} 170 96)`}
        />
      ))}
      <circle cx="170" cy="96" r="8" fill={YELLOW} />
    </Bubble>,
  ],
  sorry: [
    'Sorry',
    'Sorry',
    <Bubble key="" fill={BLUE}>
      <Dots />
      <path d="M62 68l22-9M140 68l-22-9" {...line} />
      <Sad />
      <Drop at={[60, 110]} />
    </Bubble>,
  ],
  'good-morning': [
    'Good morning',
    'Good morning',
    <g key="">
      {[0, 45, 90, 135, 180, 225, 270, 315].map((turn) => (
        <path
          key={turn}
          d="M88 26q12-26 24 0Z"
          fill="#ff9f2e"
          stroke="#ff9f2e"
          strokeWidth="5"
          strokeLinejoin="round"
          transform={`rotate(${turn} 100 88)`}
        />
      ))}
      <circle cx="100" cy="88" r="56" fill={YELLOW} />
      <Glad />
      <Cheeks />
      <Smile />
    </g>,
  ],
  'good-night': [
    'Good night',
    'Good night',
    <g key="">
      <Moon />
      <path d="M56 92q9 9 18 0M88 96q8 8 16 0M66 118q12 8 22 2" {...line} />
      <Star at={[142, 62]} size={1.3} />
      <Star at={[170, 92]} size={0.8} />
      <Star at={[172, 34]} />
    </g>,
  ],
  party: [
    'Party',
    'Party time!',
    <Bubble key="" fill={RED}>
      <Paper />
      <path d="M72 36 104-14l28 50q-30 12-60 0Z" fill={VIOLET} />
      <path d="M86 14l34 4M78 28l48 2" stroke="#fff" strokeWidth="5" />
      <circle cx="104" cy="-10" r="8" fill={YELLOW} />
      <Glad />
      <Laugh />
    </Bubble>,
  ],
  birthday: [
    'Happy birthday',
    'Happy birthday',
    <g key="">
      <Paper />
      {[70, 100, 130].map((x, i) => (
        <g key={x}>
          <rect
            x={x - 4}
            y="34"
            width="8"
            height="30"
            rx="3"
            fill={[TEAL, RED, VIOLET][i]}
          />
          <path d={`M${x} 12q11 12 0 20-11-8 0-20Z`} fill="#ff9f2e" />
        </g>
      ))}
      <rect x="42" y="62" width="116" height="92" rx="14" fill={PINK} />
      <path
        d="M42 76a14 14 0 0 1 14-14h88a14 14 0 0 1 14 14v14q-10 14-19 0-10 14-20 0-9 14-19 0-10 14-20 0-9 14-19 0-10 14-19 0Z"
        fill="#fff6ea"
      />
      <g transform="translate(-1 24)">
        <Dots />
        <Smile />
      </g>
      <rect x="28" y="150" width="144" height="10" rx="5" fill={TEAL} />
    </g>,
  ],
  crying: [
    'Crying',
    '',
    <Bubble key="" fill={BLUE}>
      <Shut />
      <path d="M68 96v34M134 96v34" {...line} stroke="#fff" strokeWidth={13} />
      <path d="M68 96v34M134 96v34" {...line} stroke={TEAR} strokeWidth={9} />
      <path
        d="M86 126q15-22 30 0Z"
        fill={INK}
        stroke={INK}
        strokeWidth="5"
        strokeLinejoin="round"
      />
    </Bubble>,
  ],
  angry: [
    'Angry',
    'Grrr!',
    <Bubble key="" fill={RED}>
      <Dots />
      <path d="M60 64l28 13M142 64l-28 13" {...line} strokeWidth={8} />
      <path d="M80 116l10-8 11 8 11-8 10 8" {...line} />
      <g fill="#cfd8dc">
        <circle cx="30" cy="34" r="11" />
        <circle cx="18" cy="22" r="8" />
        <circle cx="170" cy="34" r="11" />
        <circle cx="183" cy="22" r="8" />
      </g>
    </Bubble>,
  ],
  shocked: [
    'Shocked',
    'What?!',
    <Bubble key="" fill={VIOLET}>
      <circle cx="76" cy="82" r="18" fill="#fff" />
      <circle cx="126" cy="82" r="18" fill="#fff" />
      <circle cx="76" cy="82" r="6" fill={INK} />
      <circle cx="126" cy="82" r="6" fill={INK} />
      <ellipse cx="101" cy="122" rx="11" ry="14" fill={INK} />
      <path d="M100 14V-2M66 18l-6-14M134 18l6-14" {...line} />
    </Bubble>,
  ],
  thinking: [
    'Thinking',
    'Hmm…',
    <Bubble key="" fill={GREEN}>
      <circle cx="76" cy="84" r="13" fill="#fff" />
      <circle cx="126" cy="84" r="13" fill="#fff" />
      <circle cx="80" cy="78" r="7" fill={INK} />
      <circle cx="130" cy="78" r="7" fill={INK} />
      <path d="M62 62q12-8 24-2" {...line} />
      <path d="M88 114q12-8 26 2" {...line} />
      <g fill={BLUE}>
        <circle cx="166" cy="44" r="6" />
        <circle cx="178" cy="26" r="9" />
        <circle cx="194" cy="4" r="12" />
      </g>
    </Bubble>,
  ],
  sleepy: [
    'Sleepy',
    'So tired',
    <Bubble key="" fill={TEAL}>
      <Shut />
      <ellipse cx="101" cy="114" rx="10" ry="8" fill={INK} />
      <Zs />
    </Bubble>,
  ],
  cool: [
    'Cool',
    'Cool',
    <Bubble key="" fill={YELLOW}>
      <path d="M42 74h118" {...line} strokeWidth={8} />
      <path
        d="M52 74h42q2 32-20 32T52 74ZM108 74h42q0 32-22 32t-20-32Z"
        fill={INK}
      />
      <path
        d="M62 82l10 12M118 82l10 12"
        {...line}
        stroke="#fff"
        strokeWidth={5}
        opacity={0.7}
      />
      <path d="M86 122q18 8 32-8" {...line} />
    </Bubble>,
  ],
  'tea-time': [
    'Tea time',
    'Tea time',
    <g key="">
      <path
        d="M146 74h10a24 24 0 0 1 0 48h-10"
        {...line}
        stroke="#2e938a"
        strokeWidth={13}
      />
      <path
        d="M42 56h112v52c0 28-16 44-40 44H82c-24 0-40-16-40-44Z"
        fill={TEAL}
      />
      <ellipse cx="98" cy="57" rx="56" ry="12" fill="#a65a2a" />
      <path
        d="M76 36q-9-10 0-20t0-20M100 36q-9-10 0-20t0-20M124 36q-9-10 0-20t0-20"
        {...line}
        stroke="#b9c7c9"
      />
      <g transform="translate(-3 16)">
        <Glad />
        <Cheeks />
        <Smile />
      </g>
      <ellipse
        cx="98"
        cy="158"
        rx="72"
        ry="8"
        fill="#fff6ea"
        stroke="#e5d5c0"
        strokeWidth="3"
      />
    </g>,
  ],
  'on-my-way': [
    'On my way',
    'On my way',
    <g key="" transform="translate(8 -6)">
      <path
        d="M86 144l-20 18-14-4M122 142l16 20 14-6"
        {...line}
        strokeWidth={9}
      />
      <Bubble fill={GREEN}>
        <Dots />
        <Cheeks />
        <Laugh />
      </Bubble>
      <path d="M8 62H-12M4 88h-20M8 114H-10" {...line} />
    </g>,
  ],
  busy: [
    'Busy',
    'Busy now',
    <Bubble key="" fill={VIOLET}>
      <Dots />
      <path d="M62 66h24M116 66h24M88 106h26" {...line} />
      <path
        d="M58 122h86a7 7 0 0 1 7 7v36H51v-36a7 7 0 0 1 7-7Z"
        fill="#4e6467"
      />
      <circle cx="101" cy="143" r="7" fill="#fff" />
      <rect x="38" y="162" width="126" height="9" rx="4.5" fill="#2f4346" />
    </Bubble>,
  ],
  'well-done': [
    'Well done',
    'Well done!',
    <g key="">
      <path
        d="M100 2l26 48 55 9-39 39 8 55-50-25-50 25 8-55-39-39 55-9Z"
        fill={YELLOW}
        stroke={YELLOW}
        strokeWidth="16"
        strokeLinejoin="round"
      />
      <g transform="translate(-1 -2)">
        <Glad />
        <Cheeks />
        <Laugh />
      </g>
    </g>,
  ],
  fire: [
    'Fire',
    '',
    <g key="">
      <path
        d="M104 0c6 32 58 50 58 104 0 40-28 66-62 66s-62-26-62-64c0-28 16-42 26-62 8 6 12 14 14 22C92 52 100 28 104 0Z"
        fill="#ff7a2e"
      />
      <path
        d="M102 66c4 20 34 30 34 62 0 24-15 38-36 38s-36-14-36-36c0-26 30-38 38-64Z"
        fill={YELLOW}
      />
      <g transform="translate(-1 36)">
        <Dots />
        <Smile />
      </g>
    </g>,
  ],
  prayer: [
    'Prayer',
    'Ameen',
    <Bubble key="" fill={GREEN}>
      <Shut />
      <path d="M88 104q13 9 26 0" {...line} />
      <g fill={YELLOW} stroke={INK} strokeWidth="5" strokeLinejoin="round">
        <path d="M96 168c-22 0-34-10-38-34-1-9 11-11 14-2l5 12v-20c0-9 13-9 14 0Z" />
        <path d="M106 168c22 0 34-10 38-34 1-9-11-11-14-2l-5 12v-20c0-9-13-9-14 0Z" />
      </g>
    </Bubble>,
  ],
  'eid-mubarak': [
    'Eid Mubarak',
    'Eid Mubarak',
    <g key="">
      <Moon />
      <path d="M54 94q9 9 18 0M86 98q8 8 16 0M62 118q14 12 28 2" {...line} />
      <path d="M150 20v28" {...line} strokeWidth={4} />
      <path d="M136 62q14-24 28 0Z" fill="#2e938a" />
      <path d="M134 62h32l6 34-8 20h-28l-8-20Z" fill={TEAL} />
      <path d="M144 72h12l3 22-9 12-9-12Z" fill="#fff3b8" />
      <Star at={[112, 60]} size={1.2} />
      <Star at={[186, 40]} size={0.8} />
    </g>,
  ],
  cricket: [
    'Cricket',
    'Howzat!',
    <g key="">
      <g transform="rotate(38 160 70)">
        <rect x="153" y="-14" width="13" height="46" rx="6" fill="#31474a" />
        <rect x="142" y="26" width="35" height="112" rx="13" fill="#e8b878" />
        <path
          d="M159.5 40v84"
          stroke="#c9935a"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </g>
      <circle cx="82" cy="92" r="62" fill="#d8392f" />
      <path
        d="M38 48q26 42 2 90M126 48q-26 42-2 90"
        {...line}
        stroke="#fff"
        strokeWidth={4}
        strokeDasharray="7 8"
      />
      <g transform="translate(-19 2)">
        <Glad />
        <Laugh />
      </g>
    </g>,
  ],
};

export const PACK = Object.keys(STICKERS);
export const isInPack = (sticker: string) => Object.hasOwn(STICKERS, sticker);
/** What it is called, for people who cannot see it. */
export const stickerName = (sticker: string) =>
  isInPack(sticker) ? STICKERS[sticker]![0] : '';

export default function PackSticker({
  name,
  size,
}: {
  name: string;
  size: number | string;
}) {
  const id = useId();
  const [, words, drawing] = STICKERS[name]!;
  return (
    <svg
      viewBox="-26 -28 252 244"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {/* The white edge that stickers have. */}
      <filter id={id} x="-10%" y="-10%" width="120%" height="120%">
        <feMorphology in="SourceAlpha" operator="dilate" radius="4" />
        <feGaussianBlur stdDeviation="1.5" />
        <feComponentTransfer result="edge">
          <feFuncA type="linear" slope="6" intercept="-1.5" />
        </feComponentTransfer>
        <feFlood floodColor="#fff" />
        <feComposite in2="edge" operator="in" />
        <feMerge>
          <feMergeNode />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <g filter={`url(#${id})`}>
        <g transform={words ? undefined : 'translate(0 14)'}>{drawing}</g>
        {words && (
          <text
            x="100"
            y="204"
            textAnchor="middle"
            fontSize={words.length > 11 ? 30 : 34}
            fontWeight="800"
            fontFamily="var(--font-display), 'Bricolage Grotesque Variable', sans-serif"
            fill={INK}
          >
            {words}
          </text>
        )}
      </g>
    </svg>
  );
}
