import { useState } from 'react';

const COLOURS = ['#ffb921', '#e5484d', '#30a46c', '#3b82f6', '#a855f7'];
const PIECES = 46;

/** Paper falling over the chat for a moment. People who want less motion do not see it. */
export default function Celebration() {
  const [pieces] = useState(() =>
    Array.from({ length: PIECES }, (_, i) => ({
      left: `${Math.random() * 100}%`,
      background: COLOURS[i % COLOURS.length],
      animationDelay: `${Math.random() * 0.7}s`,
      animationDuration: `${1.8 + Math.random() * 1.2}s`,
      '--turn': `${Math.random() * 1080 - 540}deg`,
      '--drift': `${Math.random() * 160 - 80}px`,
    })),
  );
  return (
    <div
      aria-hidden="true"
      data-testid="celebration"
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden motion-reduce:hidden"
    >
      {pieces.map((style, i) => (
        <span key={i} className="paper" style={style} />
      ))}
    </div>
  );
}
