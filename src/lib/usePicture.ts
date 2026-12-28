import { useEffect, useState } from 'react';
import type { Picture } from './types';

/** A picture someone chose for a form. The one on screen is freed when it is not needed. */
export function usePicture() {
  const [picture, setPicture] = useState<Picture | null>(null);
  useEffect(
    () => () => {
      if (picture) URL.revokeObjectURL(picture.preview);
    },
    [picture],
  );
  return [picture, setPicture] as const;
}
