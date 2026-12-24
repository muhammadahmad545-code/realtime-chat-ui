export interface User {
  username: string;
  avatar: string | null;
}

export interface MessageImage {
  id: string;
  width?: number;
  height?: number;
}

export interface Message {
  _id: string;
  room: string;
  sender: string;
  avatar: string | null;
  content: string;
  image: MessageImage | null;
  clientId: string | null;
  createdAt: string;
}

export interface RoomSummary {
  name: string;
  lastMessage: Message;
  opened: boolean;
  unread: number;
  online: number;
}

/** A message on its way to the server, or one that did not get there. */
export interface OutgoingMessage {
  clientId: string;
  room: string;
  content: string;
  picture?: Picture;
  /** Set once the picture is uploaded, so trying again does not upload it twice. */
  imageId?: string;
  error?: string;
  createdAt: string;
}

/** A picture chosen on this device, ready to upload. */
export interface Picture {
  blob: Blob;
  preview: string;
  width: number;
  height: number;
}
