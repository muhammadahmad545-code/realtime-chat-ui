import { Smile } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { PARTS } from '../lib/lazy';
import { useSteady } from '../lib/useSteady';
import EmojiChoice from './EmojiChoice';
import ErrorBoundary from './ErrorBoundary';

const StickerPanel = lazy(PARTS.stickers);

/** Opens the emoji and the stickers above the message box. */
export default function EmojiButton({
  open,
  withStickers,
  onOpen,
  onEmoji,
  onSticker,
  onDraw,
}: {
  open: boolean;
  /** A message that is being changed can only have emoji. */
  withStickers: boolean;
  onOpen: (open: boolean) => void;
  onEmoji: (symbol: string) => void;
  onSticker: (sticker: string) => void;
  /** They want to draw a sticker of their own. */
  onDraw: () => void;
}) {
  const [tab, setTab] = useState<'emoji' | 'stickers'>('emoji');
  const panel = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const steady = useSteady({ onOpen });
  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      // Drawing a sticker is not a click outside.
      if (document.querySelector('dialog[open]')) return;
      const outside =
        event instanceof KeyboardEvent
          ? event.key === 'Escape'
          : !panel.current?.contains(event.target as Node);
      if (!outside) return;
      // Escape closes one thing at a time.
      if (event instanceof KeyboardEvent) {
        event.preventDefault();
        // What had the focus in here is about to go.
        if (panel.current?.contains(document.activeElement)) {
          button.current?.focus();
        }
      }
      steady.onOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    // The back button of a phone, in browsers that let a page use it.
    const back = window.CloseWatcher && new window.CloseWatcher();
    if (back) back.onclose = () => steady.onOpen(false);
    return () => {
      back?.destroy();
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open, steady]);

  return (
    <div ref={panel}>
      <button
        ref={button}
        type="button"
        className="icon-button"
        aria-label={withStickers ? 'Emoji and stickers' : 'Add an emoji'}
        aria-expanded={open}
        onClick={() => onOpen(!open)}
      >
        <Smile size={22} />
      </button>
      {open && (
        <div className="shadow-float absolute bottom-full left-3 z-20 mb-1 max-w-[calc(100vw-1.5rem)] rounded-lg sm:left-5">
          {withStickers && (
            <div className="bg-raised border-line flex gap-1 rounded-t-lg border border-b-0 p-1.5">
              {(['emoji', 'stickers'] as const).map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={tab === name}
                  className={`min-h-9 flex-1 rounded-lg text-sm font-semibold capitalize ${tab === name ? 'bg-tint' : 'text-soft hover:bg-field'}`}
                  onClick={() => setTab(name)}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
          {tab === 'stickers' && withStickers ? (
            <ErrorBoundary small="The stickers could not be loaded. Load the page again to try once more.">
              <Suspense fallback={<p className="bg-raised p-4">Loading…</p>}>
                <StickerPanel onPick={onSticker} onDraw={onDraw} />
              </Suspense>
            </ErrorBoundary>
          ) : (
            <EmojiChoice onPick={onEmoji} />
          )}
        </div>
      )}
    </div>
  );
}
