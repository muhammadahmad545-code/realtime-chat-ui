import { Brush, ImagePlus, X } from 'lucide-react';
import { useState } from 'react';
import { useChat } from '../lib/chat';
import { useUi } from '../lib/ui';
import { useLoad } from '../lib/useLoad';
import { useMakeSticker } from '../lib/useMakeSticker';
import Problem from './Problem';
import Sticker from './Sticker';
import { PACK, stickerName } from './StickerPack';

const CELL =
  'hover:bg-field focus-visible:bg-field grid aspect-square w-full place-items-center rounded-xl p-1 transition active:scale-95';

/** Choose a sticker, or make one of your own. */
export default function StickerPanel({
  onPick,
  onDraw,
}: {
  onPick: (sticker: string) => void;
  /** Opens the drawing board, to make one. */
  onDraw: () => void;
}) {
  const { call } = useChat();
  const { attempt } = useUi();
  const { data, error, reload } = useLoad<string[]>('/stickers', {
    events: ['stickers'],
  });
  const [removing, setRemoving] = useState(false);
  const { make, busy } = useMakeSticker();

  const remove = async (id: string) => {
    await attempt(() => call(`/stickers/${id}`, { method: 'DELETE' }));
    reload();
  };

  return (
    <div className="bg-raised border-line h-[min(24rem,55dvh)] w-[min(20rem,calc(100vw-1.5rem))] overflow-y-auto overscroll-contain rounded-b-lg border p-3">
      <div className="mb-1 flex items-center justify-between gap-2">
        <h3 className="font-bold">Yours</h3>
        {!!data?.length && (
          <button
            type="button"
            className="link min-h-8 px-1 text-sm"
            onClick={() => setRemoving(!removing)}
          >
            {removing ? 'Done' : 'Remove some'}
          </button>
        )}
      </div>
      {error && <Problem text={error} onRetry={reload} />}
      {data?.length === 0 && (
        <p className="text-soft mb-2 text-sm">
          Make your own from a picture or a drawing. To save a sticker that
          someone sent you, press it.
        </p>
      )}
      <ul aria-label="Your stickers" className="grid grid-cols-4 gap-1">
        {!removing && (
          <>
            <li>
              <label
                className={`${CELL} text-soft border-line focus-within:outline-brand relative cursor-pointer border-2 border-dashed text-center text-xs font-semibold focus-within:outline-2 ${busy ? 'animate-pulse' : ''}`}
              >
                <span className="grid justify-items-center gap-1">
                  <ImagePlus size={20} aria-hidden="true" />
                  Picture
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  aria-label="Make a sticker from a picture"
                  disabled={busy}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (file) void make(file);
                  }}
                />
              </label>
            </li>
            <li>
              <button
                type="button"
                className={`${CELL} text-soft border-line border-2 border-dashed text-xs font-semibold`}
                aria-label="Draw a sticker"
                disabled={busy}
                onClick={onDraw}
              >
                <span className="grid justify-items-center gap-1">
                  <Brush size={20} aria-hidden="true" />
                  Draw
                </span>
              </button>
            </li>
          </>
        )}
        {data?.map((id, i) => (
          <li key={id}>
            <button
              type="button"
              className={`${CELL} relative`}
              aria-label={
                removing
                  ? `Remove your sticker ${i + 1}`
                  : `Send your sticker ${i + 1}`
              }
              onClick={() => (removing ? void remove(id) : onPick(id))}
            >
              <Sticker sticker={id} size="100%" />
              {removing && (
                <span className="bg-ink text-ground absolute top-0 right-0 grid size-6 place-items-center rounded-full">
                  <X size={14} aria-hidden="true" />
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <h3 className="mt-4 mb-1 font-bold">For everyone</h3>
      <ul aria-label="Stickers" className="grid grid-cols-4 gap-1">
        {PACK.map((name) => (
          <li key={name}>
            <button
              type="button"
              className={CELL}
              aria-label={`Send sticker: ${stickerName(name)}`}
              data-tip={stickerName(name)}
              onClick={() => onPick(name)}
            >
              <Sticker sticker={name} size="100%" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
