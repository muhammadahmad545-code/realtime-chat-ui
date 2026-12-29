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
/** Someone's profile as you see it. */
export interface Contact extends Profile {
  blocked: boolean;
  /** Groups you are both in. */
  groups: Pick<RoomInfo, 'name' | 'title' | 'icon' | 'picture'>[];
}

interface MessageImage {
  id: string;
  width?: number;
  height?: number;
}

export interface MessageFile {
  id: string;
  name: string;
  /** In bytes. */
  size: number;
}

export interface Poll {
  options: { text: string; users: string[] }[];
  /** Everyone may choose more than one answer. */
  multiple: boolean;
  closed: boolean;
}

export type Answer = 'going' | 'maybe' | 'no';
/** Something people meet for. Its name is the text of the message. */
export interface ChatEvent {
  startsAt: string;
  /** Not known for every event. */
  endsAt: string | null;
  place: string;
  answers: Record<Answer, string[]>;
  cancelled: boolean;
}

export interface ListItem {
  id: string;
  text: string;
  /** Who put it on the list. */
  by: string;
  done: Pick<User, 'username' | 'name'> | null;
}
/** Where someone was when they sent it. */
export interface Location {
  lat: number;
  lng: number;
}
/** "failed": it was answered, but the two browsers did not reach each other. */
export type CallResult = 'answered' | 'declined' | 'missed' | 'failed';
/** Written down when a call is over. Its sender is who called. */
export interface CallRecord {
  video: boolean;
  /** How long they talked. */
  seconds: number;
  result: CallResult;
}
/** The beginning of the status that a message answers. */
export interface AboutStatus {
  text: string;
  hasImage: boolean;
}

/** Tic-tac-toe, or four in a row. */
export type GameKind = 'three' | 'four';
/** The place in the list of players. */
export type Side = 0 | 1;
export interface Game {
  kind: GameKind;
  /** The one who asked for it, and the one who took it on. */
  players: User[];
  /** From the top left. */
  board: (Side | null)[];
  /** How many there were. */
  moves: number;
  /** Who plays next. Null when it is over. */
  turn: Side | null;
  end: 'won' | 'draw' | 'stopped' | null;
  winner: string | null;
  /** The fields that won. */
  line: number[];
}
/** Something that several people share the cost of. What it was is the text of the message. */
export interface Bill {
  /** In hundredths: 1250 is 12.50. */
  amount: number;
  currency: string;
  /** Who paid all of it. Null when nobody has. */
  payer: User | null;
  shares: { user: User; amount: number; paid: boolean }[];
}
export interface NewBill {
  amount: number;
  currency: string;
  /** A username, or empty when nobody has paid yet. */
  paidBy: string;
  people: string[];
}
/** What other people can see about you. */
export interface Privacy {
  showOnline: boolean;
  showReading: boolean;
}

export interface Quote {
  _id: string;
  sender: string;
  name: string;
  content: string;
  hasImage: boolean;
  hasVoice: boolean;
  hasPoll: boolean;
  hasEvent: boolean;
  hasSticker: boolean;
  hasList: boolean;
  hasLocation: boolean;
  hasContact: boolean;
  hasCall: boolean;
  hasGame: boolean;
  hasBill: boolean;
  /** It is a picture that can be looked at once. */
  once: boolean;
  /** The name of the document. */
  file: string | null;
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
  file: MessageFile | null;
  /** A name from the pack, or the id of a picture. */
  sticker: string | null;
  /** The question is the text of the message. */
  poll: Poll | null;
  event: ChatEvent | null;
  /** Things to tick off together. Its name is the text of the message. */
  list: { items: ListItem[] } | null;
  location: Location | null;
  /** Somebody to write to. */
  contact: User | null;
  call: CallRecord | null;
  game: Game | null;
  bill: Bill | null;
  /** A picture that can be looked at once. It is not in `image`. */
  once: {
    opened: boolean;
    /** The connection may have failed: until then it can be opened again. */
    openUntil: string | null;
  } | null;
  about: AboutStatus | null;
  forwarded: boolean;
  replyTo: Quote | null;
  mentions: string[];
  /** Written for everyone in the group, with @everyone. */
  everyone: boolean;
  reactions: { emoji: string; users: string[] }[];
  clientId: string | null;
  createdAt: string;
  editedAt: string | null;
  deleted: boolean;
  pinned: boolean;
  /** When it disappears by itself. */
  expiresAt: string | null;
}

export type Role = 'member' | 'admin' | 'owner';
export type Notify = 'all' | 'mentions' | 'off';

/** In the code every chat is a room: a group, or a conversation between two people. */
export interface RoomInfo {
  /** Its address. Made by the server, and never changes. */
  name: string;
  /** What a group is called. Empty for a conversation between two people. */
  title: string;
  icon: string;
  /** Id of the picture, shown instead of the emoji. */
  picture: string | null;
  description: string;
  visibility: 'public' | 'private';
  capacity: number;
  memberCount: number;
  createdAt: string;
  /** New messages disappear after this many hours. 0 keeps them. */
  keepHours: number;
  /** Only the owner and admins write. */
  adminsOnly: boolean;
  /** The other person, when this is a direct conversation. */
  person: User | null;
}
export interface Membership {
  role: Role;
  notify: Notify;
  /** Kept above your other chats. */
  top: boolean;
  favourite: boolean;
  /** Put aside, apart from your other chats. */
  archived: boolean;
  /** When a mute you chose ends by itself. */
  quietUntil: string | null;
  mutedUntil: string | null;
  /** The names of your own lists that this chat is on. */
  lists: string[];
  /** How it looks and sounds to you. Empty: like all the others. */
  colour: string;
  backdrop: string;
  sound: string;
}
/** A chat in your list. */
export interface RoomSummary extends RoomInfo, Membership {
  online: number;
  lastMessage: Message | null;
  unread: number;
  /** You marked it as unread, to come back to it. */
  marked: boolean;
  mentions: number;
}
/** About this website, for you. */
export interface Site {
  /** Are you the one who looks after it? */
  owner: boolean;
  /** Is there somebody who reads reports? */
  takesReports: boolean;
  /** How many reports wait. Only for the owner. */
  open: number;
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
  /** When the other person was here last, if both of you show that. */
  lastSeen: string | null;
}

/** What is needed to name a chat. */
export interface ChatName {
  name: string;
  title: string;
  person: User | null;
}
/** Some messages of a chat, and whether there are others around them. */
export interface HistoryPage {
  messages: Message[];
  hasMore: boolean;
  hasNewer: boolean;
}
/** A message from any of your chats: one you saved or searched for. */
export interface MessageInChat {
  message: Message;
  room: ChatName;
}
/** Shown to the people you write with for a day. */
export interface Status {
  _id: string;
  text: string;
  /** Behind a text. One of the colours of the app. */
  colour: string;
  image: MessageImage | null;
  createdAt: string;
  expiresAt: string;
  /** By you. */
  seen: boolean;
  /** Only of your own: who has looked at it, the last one first. */
  seenBy: { user: User; at: string }[] | null;
}
export interface PersonStatuses {
  user: User;
  mine: boolean;
  /** The oldest first. */
  items: Status[];
}
/** You want to be told about this message again. */
export interface Reminder extends MessageInChat {
  at: string;
}
/** A message of yours that is sent at a later time. */
export interface LaterMessage {
  _id: string;
  room: ChatName;
  content: string;
  sendAt: string;
  /** Why it could not be sent. */
  problem: string | null;
}

export interface Notice {
  _id: string;
  type:
    'mention' | 'bill' | 'reply' | 'invite' | 'report' | 'reminder' | 'event';
  room: string;
  /** What the group is called. */
  title: string;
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
  document?: File;
  sticker?: string;
  poll?: NewPoll;
  event?: NewEvent;
  /** What is on a new checklist. */
  list?: string[];
  location?: Location;
  contact?: User;
  game?: GameKind;
  bill?: NewBill;
  /** The picture can be looked at once. */
  once?: boolean;
  /** The status it answers. */
  about?: AboutStatus & { _id: string };
  /** Set once the picture, recording or document is uploaded, so it is not uploaded twice. */
  uploadId?: string;
  /** How much of the file has left, in percent. */
  progress?: number;
  error?: string;
  /** The server was never reached; it is sent again with the next connection. */
  offline?: boolean;
  /** Saved by the server; stays a moment until the room shows the saved copy. */
  sent?: boolean;
  createdAt: string;
}

export interface NewEvent {
  startsAt: string;
  endsAt: string | null;
  place: string;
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

/** The parts of the panel next to a chat. */
export type PanelName =
  'about' | 'people' | 'pins' | 'starred' | 'shared' | 'search' | 'edit';

/** Asks the server something as the person who is signed in. */
export type Call = <T = void>(
  path: string,
  options?: { method?: string; body?: object; signal?: AbortSignal },
) => Promise<T>;

/** What goes with the next message of a chat. */
export interface Attachment {
  pictures?: Picture[];
  voice?: Voice;
  documents?: File[];
  /** The picture can be looked at once. */
  once?: boolean;
}
/** Without what is only known once it is on its way. */
export type NewMessage = Omit<
  OutgoingMessage,
  | 'clientId'
  | 'createdAt'
  | 'uploadId'
  | 'progress'
  | 'error'
  | 'offline'
  | 'sent'
>;
