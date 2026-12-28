import { useChat } from '../lib/chat';
import type { Message } from '../lib/types';
import { useUi } from '../lib/ui';
import { useLoad } from '../lib/useLoad';
import Dialog from './Dialog';
import Sticker from './Sticker';
import { isInPack, stickerName } from './StickerPack';

/** A sticker someone sent, to look at and to keep. */
export default function StickerDialog({
  message,
  mayWrite,
  onSend,
  onClose,
}: {
  message: Message;
  mayWrite: boolean;
  onSend: (sticker: string) => void;
  onClose: () => void;
}) {
  const { call } = useChat();
  const { attempt } = useUi();
  const sticker = message.sticker!;
  const ours = isInPack(sticker);
  const { data, reload } = useLoad<string[]>(ours ? null : '/stickers', {
    events: ['stickers'],
  });
  const mine = data?.includes(sticker);
  const keep = async () => {
    const path = mine
      ? `/stickers/${sticker}`
      : `/stickers/from/${message._id}`;
    await attempt(
      () => call(path, { method: mine ? 'DELETE' : 'POST' }),
      mine ? 'Removed from your stickers' : 'Added to your stickers',
    );
    reload();
  };
  return (
    <Dialog title={stickerName(sticker) || 'Sticker'} onClose={onClose}>
      <div className="grid place-items-center">
        <Sticker sticker={sticker} size={208} />
      </div>
      <p className="text-soft mt-2 text-center text-sm">
        {ours
          ? 'Everyone has this sticker. You can find it next to the emoji.'
          : `Sent by ${message.name}`}
      </p>
      <div className="mt-5 grid gap-2">
        {!ours && (
          <button
            className="button-quiet"
            disabled={!data}
            onClick={() => void keep()}
          >
            {mine ? 'Remove from my stickers' : 'Add to my stickers'}
          </button>
        )}
        {mayWrite && (ours || mine) && (
          <button
            className="button"
            onClick={() => {
              onClose();
              onSend(sticker);
            }}
          >
            Send it here too
          </button>
        )}
      </div>
    </Dialog>
  );
}
