import { useState } from 'react';
import { imageUrl } from '../lib/api';
import { coloursOf } from '../lib/colours';
import type { User } from '../lib/types';

/** The person's picture, or their first letter on a colour. */
export default function Avatar({
  user,
  size = 40,
  online,
}: {
  user: Pick<User, 'username' | 'name' | 'avatar'>;
  size?: number;
  /** Shows a green dot. The words "online" must be nearby for screen readers. */
  online?: boolean;
}) {
  const [broken, setBroken] = useState('');
  const style = { width: size, height: size };
  const [background, ink] = coloursOf(user.username);

  return (
    <span className="relative block shrink-0" style={style}>
      {user.avatar && user.avatar !== broken ? (
        <img
          src={imageUrl(user.avatar)}
          alt=""
          style={style}
          className="bg-field rounded-full object-cover"
          onError={() => setBroken(user.avatar!)}
        />
      ) : (
        <span
          aria-hidden="true"
          className="face grid place-items-center rounded-full font-bold select-none"
          style={{
            ...style,
            backgroundColor: background,
            color: ink,
            fontSize: size * 0.44,
          }}
        >
          {[...user.name][0]?.toUpperCase()}
        </span>
      )}
      {online && (
        <span className="bg-online border-ground absolute -right-0.5 -bottom-0.5 box-content size-2.5 rounded-full border-2" />
      )}
    </span>
  );
}
