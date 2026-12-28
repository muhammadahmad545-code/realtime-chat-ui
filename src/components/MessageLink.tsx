import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { MessageInChat } from '../lib/types';

/** Opens a message in its chat, with a click anywhere on its row. */
export default function MessageLink({
  message,
  room,
  className = '',
  children,
}: MessageInChat & { className?: string; children: ReactNode }) {
  return (
    <Link
      dir="auto"
      className={`whole-row font-semibold ${className}`}
      to={`/chat/${room.name}`}
      state={{ came: true, jump: message._id }}
    >
      {children}
    </Link>
  );
}
