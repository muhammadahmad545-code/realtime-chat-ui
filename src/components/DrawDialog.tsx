import { Trash2, Undo2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Picture } from '../lib/types';
import { useSafeClose } from '../lib/ui';
import Dialog from './Dialog';

const COLOURS = {
  Black: '#111827',
  Red: '#dc2626',
  Orange: '#f59e0b',
  Green: '#16a34a',
  Blue: '#2563eb',
  White: '#ffffff',
};
const PENS = { Thin: 0.005, Medium: 0.012, Thick: 0.035 };
const PAPER = { width: 1000, height: 750 };
const STICKER = { width: 800, height: 800 };

interface Line {
  colour: string;
  width: number;
  points: [x: number, y: number][];
}

function drawLine(context: CanvasRenderingContext2D, line: Line) {
  const [first, ...rest] = line.points;
  context.strokeStyle = line.colour;
  context.lineWidth = line.width;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.beginPath();
  context.moveTo(...first!);
  // A single touch makes a dot.
  if (!rest.length) context.lineTo(...first!);
  rest.forEach((point) => context.lineTo(...point));
  context.stroke();
}

/** Draws with a finger, pen or mouse: on empty paper, or on a picture. */
export default function DrawDialog({
  on,
  sticker = false,
  onClose,
  onDone,
}: {
  on?: Picture;
  /** Square paper, to make a sticker. */
  sticker?: boolean;
  onClose: () => void;
  onDone: (drawing: File) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ground, setGround] = useState<ImageBitmap | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const drawing = useRef<Line | null>(null);
  const [colour, setColour] = useState<keyof typeof COLOURS>(
    on ? 'Red' : 'Black',
  );
  const [pen, setPen] = useState<keyof typeof PENS>('Medium');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  /** Not before the picture is there, or it would be left out. */
  const canDraw = !on || !!ground;
  const close = useSafeClose(lines.length > 0, onClose);
  const { width, height } = on ?? (sticker ? STICKER : PAPER);

  useEffect(() => {
    if (!on) return;
    let open = true;
    createImageBitmap(on.blob).then(
      (picture) => open && setGround(picture),
      () => open && setProblem('This picture could not be opened.'),
    );
    return () => {
      open = false;
    };
  }, [on]);

  useEffect(() => {
    const context = canvas.current!.getContext('2d')!;
    context.fillStyle = '#fff';
    context.fillRect(0, 0, width, height);
    if (ground) context.drawImage(ground, 0, 0, width, height);
    lines.forEach((line) => drawLine(context, line));
  }, [ground, lines, width, height]);

  const pointOf = (event: React.PointerEvent): [number, number] => {
    const box = canvas.current!.getBoundingClientRect();
    return [
      ((event.clientX - box.left) / box.width) * width,
      ((event.clientY - box.top) / box.height) * height,
    ];
  };
  const stop = () => {
    const line = drawing.current;
    if (!line) return;
    drawing.current = null;
    setLines((old) => [...old, line]);
  };
  const done = () => {
    setBusy(true);
    canvas.current!.toBlob((blob) => {
      setBusy(false);
      if (!blob) return setProblem('The drawing could not be saved.');
      onDone(new File([blob], 'drawing.png', { type: 'image/png' }));
      onClose();
    }, 'image/png');
  };

  return (
    <Dialog
      title={
        on ? 'Draw on the picture' : sticker ? 'New sticker' : 'New drawing'
      }
      style={{ width: 'min(42rem, calc(100vw - 2rem))' }}
      onClose={() => void close()}
    >
      <div className="flex justify-center">
        <canvas
          ref={canvas}
          width={width}
          height={height}
          role="img"
          aria-label="Drawing area. Draw with a mouse, a pen or your finger."
          aria-busy={!canDraw}
          className={`border-line max-h-[52dvh] max-w-full touch-none rounded-xl border ${canDraw ? 'cursor-crosshair' : 'cursor-wait opacity-50'}`}
          onPointerDown={(event) => {
            // A second finger does not draw.
            if (!canDraw || event.button || !event.isPrimary) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drawing.current = {
              colour: COLOURS[colour],
              width: Math.max(2, PENS[pen] * Math.max(width, height)),
              points: [pointOf(event)],
            };
            drawLine(canvas.current!.getContext('2d')!, drawing.current);
          }}
          onPointerMove={(event) => {
            const line = drawing.current;
            if (!line || !event.isPrimary) return;
            line.points.push(pointOf(event));
            drawLine(canvas.current!.getContext('2d')!, {
              ...line,
              points: line.points.slice(-2),
            });
          }}
          onPointerUp={stop}
          onPointerCancel={stop}
        />
      </div>
      {problem && (
        <p role="alert" className="text-danger mt-3">
          {problem}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <fieldset className="flex gap-1.5">
          <legend className="sr-only">Colour</legend>
          {Object.entries(COLOURS).map(([name, value]) => (
            <label
              key={name}
              title={name}
              className="border-line has-checked:ring-brand has-focus-visible:outline-brand relative grid size-9 cursor-pointer place-items-center rounded-full border has-checked:ring-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-4"
              style={{ background: value }}
            >
              <input
                type="radio"
                name="pen-colour"
                className="sr-only"
                aria-label={name}
                checked={colour === name}
                onChange={() => setColour(name as keyof typeof COLOURS)}
              />
            </label>
          ))}
        </fieldset>
        <fieldset className="flex gap-1">
          <legend className="sr-only">Pen</legend>
          {Object.keys(PENS).map((name, i) => (
            <label
              key={name}
              title={name}
              className="hover:bg-field has-checked:bg-tint has-focus-visible:outline-brand relative grid size-10 cursor-pointer place-items-center rounded-xl has-focus-visible:outline-2"
            >
              <input
                type="radio"
                name="pen-width"
                className="sr-only"
                aria-label={name}
                checked={pen === name}
                onChange={() => setPen(name as keyof typeof PENS)}
              />
              <span
                aria-hidden="true"
                className="rounded-full bg-current"
                style={{ width: 5 + i * 6, height: 5 + i * 6 }}
              />
            </label>
          ))}
        </fieldset>
        <div className="flex">
          <button
            type="button"
            className="icon-button"
            aria-label="Undo"
            title="Undo"
            disabled={!lines.length}
            onClick={() => setLines(lines.slice(0, -1))}
          >
            <Undo2 size={20} />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label="Start again"
            title="Start again"
            disabled={!lines.length}
            onClick={() => setLines([])}
          >
            <Trash2 size={20} />
          </button>
        </div>
        <button
          type="button"
          className="button ml-auto"
          disabled={!lines.length || busy}
          onClick={done}
        >
          {sticker ? 'Make a sticker' : 'Add to message'}
        </button>
      </div>
    </Dialog>
  );
}
