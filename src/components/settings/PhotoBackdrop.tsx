import { ImagePlus, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { useChat } from '../../lib/chat';
import {
  choose,
  keepPhoto,
  photoIsKept,
  removePhoto,
  useChoice,
} from '../../lib/choices';
import { toDataAddress } from '../../lib/picture';
import { useUi } from '../../lib/ui';
import { ChoiceSlider } from './Parts';

/** A photo of your own behind the chats. It never leaves this device. */
export default function PhotoBackdrop() {
  const { me } = useChat();
  const { attempt } = useUi();
  const [photo] = useChoice('photo');
  const [backdrop] = useChoice('backdrop');
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const take = async (picked: File) => {
    setBusy(true);
    await attempt(async () => {
      keepPhoto(await toDataAddress(picked), me.username);
      if (!photoIsKept()) {
        throw new Error(
          'There is no room for this photo on your device. It is gone when you close this page.',
        );
      }
    });
    setBusy(false);
  };
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button
          className="button-quiet"
          disabled={busy}
          onClick={() => file.current?.click()}
        >
          <ImagePlus size={18} aria-hidden="true" />
          {photo ? 'Choose another photo' : 'Use your own photo'}
        </button>
        {photo && backdrop !== 'photo' && (
          <button
            className="button-quiet"
            onClick={() => choose('backdrop', 'photo')}
          >
            Show my photo again
          </button>
        )}
        {photo && (
          <button className="button-quiet" onClick={removePhoto}>
            <Trash2 size={18} aria-hidden="true" /> Remove photo
          </button>
        )}
      </div>
      <input
        ref={file}
        type="file"
        accept="image/*"
        className="hidden"
        aria-label="Photo behind your chats"
        onChange={({ target }) => {
          const picked = target.files?.[0];
          target.value = '';
          if (picked) void take(picked);
        }}
      />
      <p className="text-soft mt-2 text-sm">
        Your photo stays on this device. Nobody else can see it, and signing out
        removes it.
      </p>
      {photo && backdrop === 'photo' && (
        <div className="mt-4">
          <ChoiceSlider
            name="clear"
            title="How clear the photo is"
            least={10}
            most={100}
          />
        </div>
      )}
    </div>
  );
}
