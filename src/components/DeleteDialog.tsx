import { isDirect } from '../lib/messages';
import type { Message } from '../lib/types';
import Dialog from './Dialog';

/** Only for yourself, or for everyone if you may. */
export default function DeleteDialog({
  message,
  forAll,
  alone,
  onClose,
  onDelete,
}: {
  message: Message;
  /** You may take it away from the others as well. */
  forAll: boolean;
  /** Your notes to yourself, which nobody else has. */
  alone: boolean;
  onClose: () => void;
  onDelete: (message: Message, forAll: boolean) => void;
}) {
  const button = (text: string, all: boolean, look: string) => (
    <button
      className={`${look} w-full`}
      onClick={() => {
        onClose();
        onDelete(message, all);
      }}
    >
      {text}
    </button>
  );
  return (
    <Dialog title="Delete this message?" onClose={onClose}>
      <p className="text-soft">
        {alone
          ? 'This cannot be undone.'
          : !forAll
            ? 'It is deleted only for you. The others still see it.'
            : message.event
              ? 'If you delete it for everyone, people who said they are coming will see that the event is cancelled.'
              : isDirect(message.room)
                ? '“Delete for everyone” deletes it for both of you. This cannot be undone.'
                : '“Delete for everyone” deletes it for the whole group. This cannot be undone.'}
      </p>
      <div className="mt-5 grid gap-2">
        {forAll &&
          !alone &&
          button('Delete for everyone', true, 'button button-danger')}
        {button(
          alone ? 'Delete' : 'Delete for me',
          false,
          forAll && !alone
            ? 'button-quiet text-danger'
            : 'button button-danger',
        )}
        <button className="button-plain justify-center" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Dialog>
  );
}
