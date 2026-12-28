import { isDirect } from '../lib/messages';
import type { RoomDetails, RoomSummary } from '../lib/types';
import RoomFace from './RoomFace';

/** What stands above the first message of a chat. */
export default function ChatStart({
  name,
  known,
  title,
  notes,
  empty,
}: {
  name: string;
  known?: RoomDetails | RoomSummary;
  title: string;
  /** Your own notes: a chat with nobody else. */
  notes: boolean;
  empty: boolean;
}) {
  return (
    <div className="on-backdrop mt-auto w-fit pt-6 pb-2">
      <RoomFace name={name} room={known} size={64} />
      <h3
        dir="auto"
        className="mt-3 text-left text-2xl font-bold wrap-anywhere"
      >
        {title}
      </h3>
      <p className="text-soft mt-1 max-w-md">
        {notes
          ? 'A place for your notes, links and lists. Nobody else can see it.'
          : isDirect(name)
            ? 'Only you two can see this chat.'
            : !empty
              ? 'This is the start of your chat.'
              : 'There are no messages yet. Write the first one.'}
      </p>
    </div>
  );
}
