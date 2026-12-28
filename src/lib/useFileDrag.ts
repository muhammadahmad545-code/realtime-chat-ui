import { useEffect, useState } from 'react';

/** Is someone holding a file above the window, ready to let go? */
export function useFileDrag(on: boolean) {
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
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', stop);
    // A drag that ended somewhere else, such as with Escape.
    window.addEventListener('pointermove', stop);
    return () => {
      stop();
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', stop);
      window.removeEventListener('pointermove', stop);
    };
  }, [on]);
  return over;
}
