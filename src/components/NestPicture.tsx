/** Fixed "random" numbers, so the drawing is the same every time. */
function dice(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

const EGG =
  'M0-78C38-78 62-26 62 12 62 52 36 78 0 78S-62 52-62 12C-62-26-38-78 0-78Z';

function Egg({
  x,
  y,
  turn,
  shell,
  shade,
  speck,
  seed,
  children,
}: {
  x: number;
  y: number;
  turn: number;
  shell: string;
  shade: string;
  speck: string;
  seed: number;
  children?: React.ReactNode;
}) {
  const roll = dice(seed);
  const id = `egg-${seed}`;
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <clipPath id={id}>
        <path d={EGG} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <path d={EGG} fill={shell} />
        <path d="M70-60C74 20 30 74-60 66L-40 100 90 90Z" fill={shade} />
        {Array.from({ length: 46 }, (_, i) => (
          <ellipse
            key={i}
            cx={roll() * 124 - 62}
            cy={roll() * 156 - 78}
            rx={0.8 + roll() * 2.6}
            ry={0.8 + roll() * 1.8}
            fill={speck}
            opacity={0.35 + roll() * 0.4}
          />
        ))}
        <ellipse
          cx="-24"
          cy="-36"
          rx="11"
          ry="20"
          transform="rotate(24 -24 -36)"
          fill="#fff"
          opacity="0.35"
        />
      </g>
      {children}
    </g>
  );
}

/** Twigs drawn as loose arcs along the rim of the nest. */
function Twigs({
  count,
  seed,
  y,
  depth,
  colours,
}: {
  count: number;
  seed: number;
  y: number;
  depth: number;
  colours: string[];
}) {
  const roll = dice(seed);
  return (
    <g fill="none" strokeLinecap="round">
      {Array.from({ length: count }, (_, i) => {
        const from = roll() * 360 - 215;
        const to = from + 90 + roll() * 190;
        // Lower towards the middle, like the edge of a bowl.
        const bowl = (x: number) => 46 * (1 - (x / 215) ** 2);
        const drop = roll() * depth;
        const a = Math.max(from, -218);
        const b = Math.min(to, 218);
        const tuck = (x: number) =>
          1 - (Math.abs(x) / 218) * 0.25 * (drop / 60);
        return (
          <path
            key={i}
            d={`M${a * tuck(a)} ${y + bowl(a) + drop - 8 + roll() * 12}Q${(a + b) / 2} ${y + bowl((a + b) / 2) + drop + 10 + roll() * 14} ${b * tuck(b)} ${y + bowl(b) + drop - 8 + roll() * 12}`}
            stroke={colours[Math.floor(roll() * colours.length)]}
            strokeWidth={2.5 + roll() * 4}
          />
        );
      })}
    </g>
  );
}

/** Three eggs talking in a nest. */
export default function NestPicture({ className }: { className?: string }) {
  return (
    <svg viewBox="-260 -190 520 380" className={className} aria-hidden="true">
      <ellipse cx="0" cy="150" rx="200" ry="22" fill="#0a464c" opacity="0.22" />
      <path
        d="M-176 24Q0-46 176 24C204 60 150 154 0 156S-204 60-176 24Z"
        fill="#4a2f1c"
      />
      <Twigs
        count={26}
        seed={11}
        y={-24}
        depth={26}
        colours={['#5b3b23', '#6f4a2c', '#4a2f1c']}
      />
      <Egg
        x={-92}
        y={-20}
        turn={-14}
        seed={5}
        shell="#e9d3ae"
        shade="#cfae80"
        speck="#6b4423"
      />
      <Egg
        x={96}
        y={-16}
        turn={15}
        seed={9}
        shell="#2f7a78"
        shade="#1f5c5c"
        speck="#0c3436"
      />
      <Egg
        x={2}
        y={-44}
        turn={2}
        seed={3}
        shell="#c9f0ee"
        shade="#9bd6d6"
        speck="#3b6f73"
      >
        <g fill="#0d4a50">
          <circle className="typing-dot" cx="-24" cy="4" r="7" />
          <circle
            className="typing-dot"
            cx="0"
            cy="4"
            r="7"
            style={{ animationDelay: '0.15s' }}
          />
          <circle
            className="typing-dot"
            cx="24"
            cy="4"
            r="7"
            style={{ animationDelay: '0.3s' }}
          />
        </g>
      </Egg>
      <Twigs
        count={74}
        seed={29}
        y={6}
        depth={92}
        colours={['#8a5f39', '#a87848', '#6f4a2c', '#c39a62', '#5b3b23']}
      />
    </svg>
  );
}
