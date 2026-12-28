import type { Picture } from './types';

const MAX_BYTES = 3 * 1024 * 1024;
const MAX_SIDE = 1600;
const NOT_A_PICTURE = 'That file is not a picture this browser can open.';

const toBlob = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));

/**
 * Makes a picture smaller before it is uploaded. Drawing it again also removes hidden
 * details such as where a photo was taken.
 */
export async function preparePicture(
  file: File,
  {
    square,
    whole = false,
    most = MAX_BYTES,
  }: {
    /** The longest side of a square picture. */
    square?: number;
    /** Keeps all of it, with see-through edges, instead of cutting out the middle. */
    whole?: boolean;
    /** In bytes. */
    most?: number;
  } = {},
): Promise<Picture> {
  let source: ImageBitmap;
  try {
    source = await createImageBitmap(file);
  } catch {
    throw new Error(NOT_A_PICTURE);
  }

  // Drawing a GIF would stop it moving, so it is sent as it is.
  const keep = file.type === 'image/gif' && !square;
  const crop = whole
    ? Math.max(source.width, source.height)
    : Math.min(source.width, source.height);
  const sw = square ? crop : source.width;
  const sh = square ? crop : source.height;
  const scale = keep ? 1 : Math.min(1, (square ?? MAX_SIDE) / Math.max(sw, sh));
  const width = Math.max(1, Math.round(sw * scale));
  const height = Math.max(1, Math.round(sh * scale));

  let blob: Blob | null = file;
  if (!keep) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d')!;
    context.imageSmoothingQuality = 'high';
    const sx = (source.width - sw) / 2;
    const sy = (source.height - sh) / 2;
    context.drawImage(source, sx, sy, sw, sh, 0, 0, width, height);
    // Browsers that cannot make WebP (Safari) give back a PNG instead.
    blob = await toBlob(canvas, 'image/webp');
    if (blob && blob.type !== 'image/webp' && file.type === 'image/jpeg') {
      blob = await toBlob(canvas, 'image/jpeg');
    }
    if (blob && blob.size > MAX_BYTES) {
      // Much smaller, but without see-through parts: those would turn black.
      context.globalCompositeOperation = 'destination-over';
      context.fillStyle = '#fff';
      context.fillRect(0, 0, width, height);
      blob = await toBlob(canvas, 'image/jpeg');
    }
  }
  source.close();

  if (blob && square && square > 160 && blob.size > most) {
    return preparePicture(file, { square: square * 0.75, whole, most });
  }
  if (!blob) throw new Error('Could not read that picture.');
  if (blob.size > MAX_BYTES) {
    throw new Error('That picture is too big (3 MB at most).');
  }
  return { blob, preview: URL.createObjectURL(blob), width, height };
}

/** Small enough for the storage of a browser, which has room for a few million letters. */
const MOST_LETTERS = 1_200_000;
/** A photo as text, to keep it on this device. */
export async function toDataAddress(file: File): Promise<string> {
  for (const side of [1600, 1200, 800]) {
    let source: ImageBitmap;
    try {
      source = await createImageBitmap(file);
    } catch {
      throw new Error(NOT_A_PICTURE);
    }
    const scale = Math.min(1, side / Math.max(source.width, source.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(source.width * scale));
    canvas.height = Math.max(1, Math.round(source.height * scale));
    const context = canvas.getContext('2d')!;
    // A JPEG has no see-through parts: they would turn black.
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    source.close();
    const address = canvas.toDataURL('image/jpeg', 0.8);
    if (address.length <= MOST_LETTERS) return address;
  }
  throw new Error('That photo is too big. Please choose another one.');
}
