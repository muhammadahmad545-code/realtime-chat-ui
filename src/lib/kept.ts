import type { Attachment } from './chat';
import type { OutgoingMessage } from './types';

/** What someone wrote and nobody else has yet. Only in memory, never on the device. */
export interface Kept {
  username: string;
  drafts: Map<string, string>;
  /** Files that are not sent yet, by chat. */
  attached: Map<string, Attachment>;
  /** Changes in forms that are not saved yet, see useDraft. */
  forms: Map<string, object>;
  /** What you looked for in the list of chats, to go on with it. */
  search: Map<string, object>;
  outbox: OutgoingMessage[];
}

let kept: Kept | null = null;

/**
 * The same again when a sign-in runs out and this person signs in once more, so they lose
 * nothing. A different person starts with nothing.
 */
export function keptFor(username: string): Kept {
  if (kept?.username !== username) {
    kept = {
      username,
      drafts: new Map(),
      attached: new Map(),
      forms: new Map(),
      search: new Map(),
      outbox: [],
    };
  }
  return kept;
}

export function keepOutbox(username: string, outbox: OutgoingMessage[]) {
  if (kept?.username === username) kept.outbox = outbox;
}

export function forgetKept() {
  kept = null;
}

/** Would closing or reloading the page lose something? */
export const hasUnsaved = () =>
  !!kept &&
  (kept.attached.size > 0 ||
    kept.outbox.some((item) => !item.sent) ||
    [...kept.drafts.values()].some((text) => text.trim()) ||
    [...kept.forms.values()].some((typed) => Object.keys(typed).length));
