import { useState } from 'react';
import { imageUrl } from '../lib/api';
import PackSticker, { isInPack } from './StickerPack';

/** One of ours, or one that somebody made. What it is called must be nearby. */
export default function Sticker({
  sticker,
  size,
}: {
  sticker: string;
  size: number | string;
}) {
  const [broken, setBroken] = useState(false);
  if (isInPack(sticker)) return <PackSticker name={sticker} size={size} />;
  if (broken) {
    return (
      <span className="text-soft grid place-items-center p-4 text-sm italic">
        This sticker is no longer available
      </span>
    );
  }
  return (
    <img
      src={imageUrl(sticker)}
      alt=""
      loading="lazy"
      className="object-contain"
      style={{ width: size, height: size }}
      onError={() => setBroken(true)}
    />
  );
}
