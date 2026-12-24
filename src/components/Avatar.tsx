import { useState } from 'react';
import { imageUrl } from '../lib/api';
import type { User } from '../lib/types';

/** Background and letter colours. */
const COLOURS = [
  ['#8fd3d6', '#0b3a3e'],
  ['#dba980', '#3d1f08'],
  ['#e9dcbc', '#4a3a17'],
  ['#2c6b66', '#e9f6f4'],
  ['#a5cfae', '#16361f'],
  ['#aecbe8', '#132f4c'],
  ['#d3bd97', '#40300f'],
  ['#a8503a', '#fff1ec'],
] as const;

/** The same name always gets the same colours. */
function coloursOf(name: string) {
  let hash = 7;
  for (const char of name.toLowerCase()) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return COLOURS[hash % COLOURS.length]!;
}

/** The person's picture, or their first letter on a colour. */
export default function Avatar({
  user,
  size = 40,
}: {
  user: User;
  size?: number;
}) {
  const [broken, setBroken] = useState('');
  const style = { width: size, height: size };

  if (user.avatar && user.avatar !== broken) {
    return (
      <img
        src={imageUrl(user.avatar)}
        alt=""
        style={style}
        className="bg-field shrink-0 rounded-full object-cover"
        onError={() => setBroken(user.avatar!)}
      />
    );
  }

  const [background, ink] = coloursOf(user.username);
  return (
    <svg
      viewBox="0 0 40 40"
      style={style}
      className="shrink-0 rounded-full"
      aria-hidden="true"
    >
      <rect width="40" height="40" fill={background} />
      <text
        x="20"
        y="20.5"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="18"
        fontWeight="700"
        fill={ink}
      >
        {user.username[0]!.toUpperCase()}
      </text>
    </svg>
  );
}
