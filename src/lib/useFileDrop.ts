import { useEffect, useState } from 'react';
import { useSteady } from './useSteady';

/**
 * Takes files that are dropped anywhere in the window, unless a dialog is open. True while
 * someone holds one above it.
 */
export function useFileDrop(on: boolean, onFiles: (files: File[]) => void) {
  const steady = useSteady({ onFiles });
  const [over, setOver] = useState(false);
  useEffect(() => {
    if (!on) return;
    const enter = (event: DragEvent) => {
      const files = event.dataTransfer?.types.includes('Files');
      if (files && !document.querySelector('dialog[open]')) setOver(true);
    };
    // Going from one part of the page to the next also leaves something.
    const leave = (event: DragEvent) => {
      if (!event.relatedTarget) setOver(false);
    };
    const stop = () => setOver(false);
    const drop = (event: DragEvent) => {
      stop();
      const files = [...(event.dataTransfer?.files ?? [])];
      if (files.length && !document.querySelector('dialog[open]')) {
        steady.onFiles(files);
      }
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    // A drag that ended somewhere else, such as with Escape.
    window.addEventListener('pointermove', stop);
    return () => {
      stop();
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
      window.removeEventListener('pointermove', stop);
    };
  }, [on, steady]);
  return over;
}
