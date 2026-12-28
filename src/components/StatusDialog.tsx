import { ImagePlus, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useChat } from '../lib/chat';
import { isBlank } from '../lib/messages';
import { preparePicture } from '../lib/picture';
import { COLOURS, type Colour } from '../lib/theme';
import type { Picture } from '../lib/types';
import { useSafeClose, useUi } from '../lib/ui';
import Dialog from './Dialog';

const MAX_LENGTH = 300;

/** Writes something on a colour, or shows a picture, for a day. */
export default function StatusDialog({ onClose }: { onClose: () => void }) {
  const { call } = useChat();
  const { attempt } = useUi();
  const [text, setText] = useState('');
  const [colour, setColour] = useState<Colour>('petrol');
  const [picture, setPicture] = useState<Picture | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const close = useSafeClose(!!text || !!picture, onClose);
  useEffect(
    () => () => {
      if (picture) URL.revokeObjectURL(picture.preview);
    },
    [picture],
  );

  const choose = async (chosen: File) => {
    setError('');
    try {
      setPicture(await preparePicture(chosen));
    } catch (problem) {
      setError((problem as Error).message);
    }
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (isBlank(text) && !picture) {
      return setError('Write something or add a picture.');
    }
    setBusy(true);
    const done = await attempt(async () => {
      let image = {};
      if (picture) {
        const form = new FormData();
        form.append('image', picture.blob, 'status');
        const { id } = await call<{ id: string }>('/chat/images', {
          method: 'POST',
          body: form,
        });
        image = {
          imageId: id,
          imageWidth: picture.width,
          imageHeight: picture.height,
        };
      }
      await call('/statuses', {
        method: 'POST',
        body: { text: text.trim(), colour, ...image },
      });
    }, 'Your status is up for 24 hours');
    setBusy(false);
    if (done) onClose();
  };

  return (
    <Dialog title="New status" onClose={() => void close()}>
      <form onSubmit={(event) => void submit(event)}>
        <div
          data-colour={colour}
          className="status-paper relative flex h-72 flex-col overflow-hidden rounded-2xl text-white"
        >
          {picture && (
            <>
              <img
                src={picture.preview}
                alt="Your picture"
                className="min-h-0 w-full flex-1 bg-black object-contain"
              />
              <button
                type="button"
                className="absolute top-2 right-2 grid size-10 place-items-center rounded-full bg-black/65"
                aria-label="Remove the picture"
                data-tip="Remove the picture"
                onClick={() => setPicture(null)}
              >
                <X size={19} />
              </button>
            </>
          )}
          <textarea
            dir="auto"
            className={`resize-none bg-transparent text-center outline-none placeholder:text-white/80 ${picture ? 'h-16 bg-black/40 px-4 py-2.5' : `font-display field-sizing-content my-auto max-h-full px-6 py-4 font-bold ${text.length > 120 ? 'text-lg' : 'text-2xl'}`}`}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={picture ? 'Say something about it' : 'What is new?'}
            aria-label="Text of your status"
            maxLength={MAX_LENGTH}
            autoFocus
          />
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          {!picture && (
            <fieldset className="flex flex-wrap gap-1">
              <legend className="sr-only">Colour</legend>
              {(Object.keys(COLOURS) as Colour[]).map((value) => (
                <label
                  key={value}
                  data-tip={COLOURS[value]}
                  className="has-checked:border-brand has-focus-visible:ring-brand grid size-10 cursor-pointer place-items-center rounded-full border-2 border-transparent has-focus-visible:ring-2"
                >
                  <input
                    type="radio"
                    name="status-colour"
                    className="sr-only"
                    aria-label={COLOURS[value]}
                    checked={colour === value}
                    onChange={() => setColour(value)}
                  />
                  <span
                    aria-hidden="true"
                    data-colour={value}
                    className="colour-sample size-7 rounded-full"
                  />
                </label>
              ))}
            </fieldset>
          )}
          <button
            type="button"
            className="button-quiet"
            onClick={() => file.current?.click()}
          >
            <ImagePlus size={18} aria-hidden="true" />
            {picture ? 'Another picture' : 'Picture'}
          </button>
          <input
            ref={file}
            type="file"
            accept="image/*"
            hidden
            aria-label="Picture for your status"
            onChange={(event) => {
              const chosen = event.target.files?.[0];
              event.target.value = '';
              if (chosen) void choose(chosen);
            }}
          />
        </div>
        {error && (
          <p role="alert" className="text-danger mt-3">
            {error}
          </p>
        )}
        <p className="text-soft mt-4 text-sm">
          Everyone you have written to in a private chat sees it for 24 hours.
        </p>
        <button className="button mt-4 w-full" disabled={busy}>
          {busy ? 'Sharing…' : 'Share'}
        </button>
      </form>
    </Dialog>
  );
}
