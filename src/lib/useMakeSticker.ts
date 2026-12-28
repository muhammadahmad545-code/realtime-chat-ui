import { useCallback, useState } from 'react';
import { formWith } from './api';
import { useChat } from './chat';
import { preparePicture } from './picture';
import { useUi } from './ui';

const SIDE = 400;
/** What the server takes. */
const MAX_BYTES = 400 * 1024;

/** Turns a picture or drawing into a sticker of your own. The lists hear of it live. */
export function useMakeSticker() {
  const { call } = useChat();
  const { attempt } = useUi();
  const [busy, setBusy] = useState(false);
  const make = useCallback(
    async (file: File) => {
      setBusy(true);
      await attempt(async () => {
        const picture = await preparePicture(file, {
          square: SIDE,
          whole: true,
          most: MAX_BYTES,
        });
        URL.revokeObjectURL(picture.preview);
        await call('/stickers', {
          method: 'POST',
          body: formWith('image', picture.blob, 'sticker'),
        });
      }, 'Your sticker is ready');
      setBusy(false);
    },
    [call, attempt],
  );
  return { make, busy };
}
