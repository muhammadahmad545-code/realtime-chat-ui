import { useChat } from '../lib/chat';
import { isOwnNotes, plainText, runsOver, seenBy } from '../lib/messages';
import type { Message, RoomDetails, User } from '../lib/types';
import DeleteDialog from './DeleteDialog';
import ForwardDialog from './ForwardDialog';
import OnceViewer from './OnceViewer';
import PeopleDialog from './PeopleDialog';
import type { Group } from './PeopleDialog';
import RemindDialog from './RemindDialog';
import ReportDialog from './ReportDialog';
import StickerDialog from './StickerDialog';

export interface Asked {
  what:
    | 'remove'
    | 'forward'
    | 'report'
    | 'remind'
    | 'sticker'
    | 'once'
    | 'info'
    | 'votes'
    | 'answers';
  message: Message;
}

/** Whatever is open about one message. */
export default function MessageDialogs({
  asked: { what, message },
  now,
  room,
  readers,
  personOf,
  mayAnswer,
  onClose,
  onDelete,
  onPerson,
  onLook,
  onSticker,
}: {
  asked: Asked;
  /** The message with what has changed since. */
  now: Message;
  room: RoomDetails | null;
  /** The last message that each person has read. */
  readers: Record<string, string>;
  personOf: (username: string) => User;
  mayAnswer: boolean;
  onClose: () => void;
  onDelete: (message: Message, forAll: boolean) => void;
  onPerson: (username: string) => void;
  /** They have opened a picture that can be seen once. */
  onLook: () => void;
  onSticker: (sticker: string) => void;
}) {
  const { me } = useChat();
  const people = (title: string, empty: string, groups: Group[]) => (
    <PeopleDialog
      title={title}
      groups={groups}
      empty={empty}
      personOf={personOf}
      onPerson={onPerson}
      onClose={onClose}
    />
  );
  switch (what) {
    case 'remove':
      return (
        <DeleteDialog
          message={message}
          forAll={
            message.sender === me.username || runsOver(room, message.sender)
          }
          alone={!!room && isOwnNotes(room, me.username)}
          onClose={onClose}
          onDelete={onDelete}
        />
      );
    case 'forward':
      return <ForwardDialog message={message} onClose={onClose} />;
    case 'remind':
      return <RemindDialog message={message} onClose={onClose} />;
    case 'report':
      return (
        room && <ReportDialog message={message} room={room} onClose={onClose} />
      );
    case 'once':
      return <OnceViewer message={message} onLook={onLook} onClose={onClose} />;
    case 'sticker':
      return (
        <StickerDialog
          message={message}
          mayWrite={mayAnswer}
          onSend={onSticker}
          onClose={onClose}
        />
      );
    case 'votes':
      return people(
        'Votes',
        `Nobody has voted on “${plainText(now.content)}” yet.`,
        (now.poll?.options ?? []).map(({ text, users }) => ({
          title: text,
          usernames: users,
        })),
      );
    case 'answers': {
      const { going = [], maybe = [], no = [] } = now.event?.answers ?? {};
      return people('Who comes', 'Nobody has answered yet.', [
        { title: 'Coming', usernames: going },
        { title: 'Maybe', usernames: maybe },
        { title: 'Cannot come', usernames: no },
      ]);
    }
    case 'info':
      return people(
        'Seen and reactions',
        'Nobody else has seen this message or reacted to it yet.',
        [
          ...now.reactions.map(({ emoji, users }) => ({
            title: emoji,
            usernames: users,
          })),
          {
            title: 'Seen by',
            usernames: seenBy(now, readers).filter(
              (username) => username !== me.username,
            ),
          },
        ],
      );
  }
}
