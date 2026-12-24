const TEXT = {
  fontSize: 21,
  fontWeight: 600,
  dominantBaseline: 'central',
} as const;

/** A short conversation in speech bubbles: text, a picture, "seen" and typing. */
export default function ChatPicture({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 520 420" className={className} aria-hidden="true">
      {/* A question */}
      <path
        d="M46 26H270a26 26 0 0 1 26 26V68a26 26 0 0 1-26 26H46L20 108V52A26 26 0 0 1 46 26Z"
        className="fill-raised"
      />
      <text x="46" y="60" className="fill-ink" {...TEXT}>
        Are we still on for four?
      </text>

      {/* The answer, seen */}
      <path
        d="M272 122H474a26 26 0 0 1 26 26V204L474 190H272a26 26 0 0 1-26-26V148a26 26 0 0 1 26-26Z"
        className="fill-mine"
      />
      <text x="272" y="156" className="fill-on-mine" {...TEXT}>
        Yes, on my way now!
      </text>
      <g
        className="stroke-brand"
        fill="none"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m446 217 6 6 12-13" />
        <path d="m461 222 1 1 12-13" />
      </g>

      {/* A picture */}
      <path
        d="M46 214H226a26 26 0 0 1 26 26V352a26 26 0 0 1-26 26H46L20 392V240A26 26 0 0 1 46 214Z"
        className="fill-raised"
      />
      <clipPath id="photo">
        <rect x="30" y="224" width="212" height="144" rx="18" />
      </clipPath>
      <g clipPath="url(#photo)">
        <rect x="30" y="224" width="212" height="144" fill="#bfe3f2" />
        <circle cx="190" cy="262" r="17" fill="#ffbf2e" />
        <path d="M20 332 92 262l46 44 30-26 84 74v20H20Z" fill="#6f9fb0" />
        <path d="M92 262l46 44-26 6-14-14-12 10-22-18Z" fill="#fff" />
        <path d="M20 340q60-26 120-6t112-8v50H20Z" fill="#0d5a61" />
      </g>

      {/* Someone typing */}
      <path
        d="M384 262h90a26 26 0 0 1 26 26v56l-26-14h-90a26 26 0 0 1-26-26V288a26 26 0 0 1 26-26Z"
        className="fill-accent"
      />
      <g className="fill-on-accent">
        {[404, 429, 454].map((x, i) => (
          <circle
            key={x}
            className="typing-dot"
            cx={x}
            cy="296"
            r="7"
            style={{ animationDelay: `${i * 0.15}s` }}
          />
        ))}
      </g>
    </svg>
  );
}
