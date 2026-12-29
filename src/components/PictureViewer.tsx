import {
  ChevronLeft,
  ChevronRight,
  Download,
  MessageSquare,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { imageUrl } from '../lib/api';
import { clockTime, dayName, toLocalInput } from '../lib/dates';
import { savePicture } from '../lib/files';
import type { Message } from '../lib/types';
import { useUi } from '../lib/ui';
import Dialog from './Dialog';

const SWIPE_PX = 60;
const BUTTON =
  'grid size-11 place-items-center rounded-full bg-black/70 text-white hover:bg-white/25 disabled:invisible';

/** Shows a picture as big as the screen, and leads to the others around it. */
export default function PictureViewer({
  pictures,
  id,
  onLook,
  onShow,
  onClose,
}: {
  /** Messages with a picture, in order. */
  pictures: Message[];
  id: string;
  onLook: (id: string) => void;
  /** Leads to the message, when it is not on the page behind this. */
  onShow?: (id: string) => void;
  onClose: () => void;
}) {
  const { attempt } = useUi();
  const [zoomed, setZoomed] = useState(false);
  const [saving, setSaving] = useState(false);
  const touch = useRef({ x: 0, y: 0 });
  const at = pictures.findIndex((message) => message._id === id);
  const message = pictures[at];
  const go = (step: number) => {
    const next = pictures[at + step];
    if (!next) return;
    setZoomed(false);
    onLook(next._id);
  };
  // Deleted while you look at it.
  const gone = !message;
  useEffect(() => {
    if (gone) onClose();
  }, [gone, onClose]);
  if (!message?.image) return null;

  const save = async () => {
    setSaving(true);
    const day = toLocalInput(new Date(message.createdAt)).slice(0, 10);
    await attempt(() =>
      savePicture(imageUrl(message.image!.id), `picture-${day}`),
    );
    setSaving(false);
  };
  const button = (Icon: LucideIcon, text: string, act: () => void) => (
    <button className={BUTTON} aria-label={text} data-tip={text} onClick={act}>
      <Icon size={21} />
    </button>
  );
  return (
    <Dialog look="full" title="Picture" onClose={onClose}>
      <div
        className="flex h-full flex-col"
        onKeyDown={(event) => {
          // While zoomed in, the keys move the picture.
          if (zoomed) return;
          if (event.key === 'ArrowLeft') go(-1);
          if (event.key === 'ArrowRight') go(1);
        }}
      >
        <div className="flex items-center gap-2 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pr-16">
          <p className="min-w-0 flex-1 text-sm">
            <span className="block truncate font-semibold">{message.name}</span>
            <span className="block truncate">
              {dayName(message.createdAt)}, {clockTime(message.createdAt)}
              {pictures.length > 1 && ` (${at + 1} of ${pictures.length})`}
            </span>
          </p>
          {onShow &&
            button(MessageSquare, 'Show in the chat', () =>
              onShow(message._id),
            )}
          {button(
            zoomed ? ZoomOut : ZoomIn,
            zoomed ? 'Make smaller' : 'Make bigger',
            () => setZoomed(!zoomed),
          )}
          <button
            className={BUTTON}
            aria-label="Save to this device"
            data-tip="Save to this device"
            disabled={saving}
            onClick={() => void save()}
          >
            <Download size={21} />
          </button>
        </div>
        <div
          key={message._id}
          className={`grid min-h-0 flex-1 overflow-auto p-2 ${zoomed ? 'place-items-start' : 'place-items-center'}`}
          tabIndex={zoomed ? 0 : undefined}
          // Next to the picture is outside of it.
          onClick={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
          onTouchStart={(event) => {
            const finger = event.touches[0];
            touch.current = { x: finger!.clientX, y: finger!.clientY };
          }}
          onTouchEnd={(event) => {
            const finger = event.changedTouches[0];
            const x = finger!.clientX - touch.current.x;
            const y = finger!.clientY - touch.current.y;
            const sideways =
              Math.abs(x) > SWIPE_PX && Math.abs(x) > 2 * Math.abs(y);
            if (!zoomed && sideways) go(x < 0 ? 1 : -1);
          }}
        >
          <img
            src={imageUrl(message.image.id)}
            alt={`Picture from ${message.name}`}
            className={
              zoomed
                ? 'm-auto w-[max(200%,60rem)] max-w-none cursor-zoom-out'
                : 'max-h-full max-w-full cursor-zoom-in rounded-lg object-contain'
            }
            onClick={() => setZoomed(!zoomed)}
          />
        </div>
        {!zoomed && pictures.length > 1 && (
          <>
            <button
              className={`${BUTTON} absolute top-1/2 left-2 -translate-y-1/2`}
              aria-label="Previous picture"
              disabled={at === 0}
              onClick={() => go(-1)}
            >
              <ChevronLeft size={24} />
            </button>
            <button
              className={`${BUTTON} absolute top-1/2 right-2 -translate-y-1/2`}
              aria-label="Next picture"
              disabled={at === pictures.length - 1}
              onClick={() => go(1)}
            >
              <ChevronRight size={24} />
            </button>
          </>
        )}
      </div>
    </Dialog>
  );
}
