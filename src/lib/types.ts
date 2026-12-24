/** What everyone can see about a person. */
export interface User {
  username: string;
  /** The chosen name, or the username. */
  name: string;
  avatar: string | null;
  status: string;
}
export interface Profile extends User {
  bio: string;
  since: string;
}

export interface MessageImage {
  id: string;
  width?: number;
  height?: number;
}

export interface Poll {
  options: { text: string; users: string[] }[];
  /** Everyone may choose more than one answer. */
  multiple: boolean;
  closed: boolean;
}

export interface Quote {
  _id: string;
  sender: string;
  name: string;
  content: string;
  hasImage: boolean;
  hasVoice: boolean;
  hasPoll: boolean;
  deleted: boolean;
}

export interface Message {
  _id: string;
  room: string;
  sender: string;
  name: string;
  avatar: string | null;
  content: string;
  image: MessageImage | null;
  voice: { id: string; seconds: number } | null;
  /** The question is the text of the message. */
  poll: Poll | null;
  forwarded: boolean;
  replyTo: Quote | null;
  mentions: string[];
  reactions: { emoji: string; users: string[] }[];
  clientId: string | null;
  createdAt: string;
  editedAt: string | null;
  deleted: boolean;
  pinned: boolean;
}

export type Role = 'member' | 'admin' | 'owner';
export type Notify = 'all' | 'mentions' | 'off';

export interface RoomInfo {
  name: string;
  icon: string;
  description: string;
  visibility: 'public' | 'private';
  capacity: number;
  memberCount: number;
  createdAt: string;
  /** The other person, when this is a direct conversation. */
  person: User | null;
}
export interface Membership {
  role: Role;
  notify: Notify;
  /** Kept above your other chats. */
  top: boolean;
  mutedUntil: string | null;
}
/** A room in your list. */
export interface RoomSummary extends RoomInfo, Membership {
  online: number;
  lastMessage: Message | null;
  unread: number;
  mentions: number;
}
export interface FoundRoom extends RoomInfo {
  online: number;
  joined: boolean;
}

export interface Member {
  user: User;
  role: Role;
  mutedUntil: string | null;
  online: boolean;
}
export interface RoomDetails extends RoomInfo, Membership {
  members: Member[];
  /** You blocked the person you are writing with. */
  blocked: boolean;
}

/** A message you keep to find it again, and the chat it is in. */
export interface SavedMessage {
  message: Message;
  room: { name: string; person: User | null };
}

export interface Notice {
  _id: string;
  type: 'mention' | 'reply' | 'invite' | 'report';
  room: string;
  from: Pick<User, 'username' | 'name' | 'avatar'>;
  messageId: string | null;
  text: string;
  read: boolean;
  createdAt: string;
}

/** A message on its way to the server, or one that did not get there. */
export interface OutgoingMessage {
  clientId: string;
  room: string;
  content: string;
  replyTo?: Quote;
  picture?: Picture;
  voice?: Voice;
  poll?: NewPoll;
  /** Set once the picture or recording is uploaded, so it is not uploaded twice. */
  uploadId?: string;
  error?: string;
  /** The server was never reached; it is sent again with the next connection. */
  offline?: boolean;
  /** Saved by the server; stays a moment until the room shows the saved copy. */
  sent?: boolean;
  createdAt: string;
}

export interface NewPoll {
  options: string[];
  multiple: boolean;
}

/** A recording made on this device, ready to upload. */
export interface Voice {
  blob: Blob;
  preview: string;
  seconds: number;
}

/** A picture chosen on this device, ready to upload. */
export interface Picture {
  blob: Blob;
  preview: string;
  width: number;
  height: number;
}
