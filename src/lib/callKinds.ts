import { Phone, Video } from 'lucide-react';
import { GONE, isOwnNotes } from './messages';
import type { RoomDetails } from './types';

/** The two ways to call someone: with or without the camera. */
export const CALL_KINDS = [
  [Phone, 'Voice call', false],
  [Video, 'Video call', true],
] as const;

/** Only in private chats, while the other person can still write to you. */
export const canCallIn = (room: RoomDetails, me: string) =>
  !!room.person &&
  room.person.username !== GONE &&
  !room.blocked &&
  !isOwnNotes(room, me);
