import type { EmojiClickData } from 'emoji-picker-react';
import { ImagePlus, SendHorizontal, Smile, X } from 'lucide-react';
import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useChat } from '../lib/chat';
import { preparePicture } from '../lib/picture';
import type { Picture } from '../lib/types';

const EmojiPanel = lazy(() => import('./EmojiPanel'));
const MAX_LENGTH = 2000;
const TYPING_EVERY_MS = 2500;
const now = () => performance.now();

export default function Composer({
  room,
  onTyping,
  onSent,
}: {
  room: string;
  onTyping: (typing: boolean) => void;
  onSent: () => void;
}) {
  const { send, drafts } = useChat();
  const [text, setText] = useState(drafts.get(room) ?? '');
  const [picture, setPicture] = useState<Picture | null>(null);
  const [error, setError] = useState('');
  const [emoji, setEmoji] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const typingSent = useRef(-Infinity);

  // Grow with the text, up to about six lines.
  useLayoutEffect(() => {
    const area = input.current!;
    area.style.height = 'auto';
    area.style.height = `${Math.min(area.scrollHeight + 2, 168)}px`;
  }, [text]);

  // Only where there is a real keyboard: on a phone this would open the on-screen one.
  useEffect(() => {
    if (matchMedia('(pointer: fine)').matches) input.current?.focus();
  }, []);

  useEffect(() => {
    if (!emoji) return;
    const close = (event: Event) => {
      const outside =
        event instanceof KeyboardEvent
          ? event.key === 'Escape'
          : !panel.current?.contains(event.target as Node);
      if (outside) setEmoji(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [emoji]);

  const change = (value: string) => {
    setText(value);
    drafts.set(room, value);
    if (!value.trim()) stopTyping();
    else if (now() - typingSent.current > TYPING_EVERY_MS) {
      typingSent.current = now();
      onTyping(true);
    }
  };

  const stopTyping = () => {
    if (typingSent.current < 0) return;
    typingSent.current = -Infinity;
    onTyping(false);
  };

  const addPicture = async (chosen: File) => {
    setError('');
    try {
      const next = await preparePicture(chosen);
      if (picture) URL.revokeObjectURL(picture.preview);
      setPicture(next);
      input.current?.focus();
    } catch (problem) {
      setError((problem as Error).message);
    }
  };

  const addEmoji = ({ emoji: symbol }: EmojiClickData) => {
    const area = input.current!;
    const { selectionStart: start, selectionEnd: end } = area;
    const next = text.slice(0, start) + symbol + text.slice(end);
    if (next.length > MAX_LENGTH) return;
    change(next);
    const caret = start + symbol.length;
    requestAnimationFrame(() => area.setSelectionRange(caret, caret));
  };

  const ready = !!text.trim() || !!picture;
  const submit = () => {
    if (!ready) return;
    send(room, text.trim(), picture ?? undefined);
    setText('');
    drafts.delete(room);
    setPicture(null);
    setError('');
    setEmoji(false);
    typingSent.current = -Infinity;
    onSent();
    input.current?.focus();
  };

  return (
    <form
      className="relative px-3 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {error && (
        <p role="alert" className="text-danger pb-2 text-sm">
          {error}
        </p>
      )}
      {picture && (
        <div className="relative mb-2 w-fit">
          <img
            src={picture.preview}
            alt="Picture to send"
            className="border-line max-h-32 max-w-48 rounded-xl border"
          />
          <button
            type="button"
            className="bg-ink text-ground absolute -top-2 -right-2 grid size-7 place-items-center rounded-full"
            aria-label="Remove picture"
            onClick={() => {
              URL.revokeObjectURL(picture.preview);
              setPicture(null);
            }}
          >
            <X size={16} />
          </button>
        </div>
      )}
      <div className="bg-field focus-within:ring-brand flex items-end rounded-2xl focus-within:ring-2">
        <div ref={panel}>
          <button
            type="button"
            className="icon-button"
            aria-label="Add an emoji"
            aria-expanded={emoji}
            onClick={() => setEmoji(!emoji)}
          >
            <Smile size={22} />
          </button>
          {emoji && (
            <div className="absolute bottom-full left-3 z-20 max-w-[calc(100vw-1.5rem)] sm:left-5">
              <Suspense
                fallback={
                  <p className="bg-raised rounded-xl p-4 shadow-lg">Loading…</p>
                }
              >
                <EmojiPanel onPick={addEmoji} />
              </Suspense>
            </div>
          )}
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label="Add a picture"
          onClick={() => file.current?.click()}
        >
          <ImagePlus size={22} />
        </button>
        <input
          ref={file}
          type="file"
          accept="image/*"
          hidden
          aria-label="Picture"
          onChange={(event) => {
            const chosen = event.target.files?.[0];
            event.target.value = '';
            if (chosen) void addPicture(chosen);
          }}
        />
        <textarea
          ref={input}
          rows={1}
          dir="auto"
          value={text}
          maxLength={MAX_LENGTH}
          placeholder={`Message #${room}`}
          aria-label={`Message #${room}`}
          className="placeholder:text-soft min-h-11 min-w-0 flex-1 resize-none bg-transparent px-1 py-2.5 leading-6 outline-none"
          onChange={(event) => change(event.target.value)}
          onBlur={stopTyping}
          onPaste={(event) => {
            const pasted = [...event.clipboardData.files].find((f) =>
              f.type.startsWith('image/'),
            );
            if (!pasted) return;
            event.preventDefault();
            void addPicture(pasted);
          }}
          onKeyDown={(event) => {
            // On a touch keyboard Enter makes a new line; the button sends.
            if (
              event.key === 'Enter' &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing &&
              matchMedia('(pointer: fine)').matches
            ) {
              event.preventDefault();
              submit();
            }
          }}
        />
        <button
          className="bg-brand text-on-brand hover:bg-brand-strong m-1 grid size-9 shrink-0 place-items-center rounded-xl transition disabled:opacity-35"
          disabled={!ready}
          aria-label="Send"
        >
          <SendHorizontal size={19} />
        </button>
      </div>
      {text.length > MAX_LENGTH - 200 && (
        <p className="text-soft mt-1 text-right text-xs">
          {MAX_LENGTH - text.length} characters left
        </p>
      )}
    </form>
  );
}
