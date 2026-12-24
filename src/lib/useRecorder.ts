import { useEffect, useRef, useState } from 'react';
import type { Voice } from './types';

/** Five minutes, the same as on the server. */
const MAX_SECONDS = 300;
/** Nearly every browser plays the first one; Safari may only record the second. */
const TYPES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'];
/** Clear speech, and five minutes stay well below the size limit. */
const BITS_PER_SECOND = 48_000;

/** What happens with a recording once it is stopped. */
export type After = 'keep' | 'send' | 'drop';

async function openMicrophone(): Promise<MediaStream> {
  if (!navigator.mediaDevices || !('MediaRecorder' in window)) {
    throw new Error('This browser cannot record sound here.');
  }
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (error) {
    throw new Error(
      (error as Error).name === 'NotAllowedError'
        ? 'Your browser does not allow this site to use the microphone. You can change that next to the address of the page.'
        : 'No microphone was found.',
    );
  }
}

/**
 * Records a voice message. Leaving the page part while recording ends the recording and
 * keeps it, so nothing that was said is lost.
 */
export function useRecorder(onDone: (voice: Voice, after: After) => void) {
  /** Seconds recorded so far; null while not recording. */
  const [seconds, setSeconds] = useState<number | null>(null);
  /** The browser asks for permission, or the microphone needs a moment. */
  const [starting, setStarting] = useState(false);
  const stopNow = useRef<((after: After) => void) | null>(null);
  /** Goes up when the start is called off. */
  const tries = useRef(0);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps -- the newest number is meant
      tries.current++;
      stopNow.current?.('keep');
    };
  }, []);

  const start = async () => {
    if (starting || stopNow.current) return;
    const mine = ++tries.current;
    setStarting(true);
    let stream: MediaStream;
    try {
      stream = await openMicrophone();
    } catch (error) {
      if (mine !== tries.current) return;
      setStarting(false);
      throw error;
    }
    const release = () => stream.getTracks().forEach((track) => track.stop());
    // Called off, or gone, while the browser was still asking.
    if (mine !== tries.current) return release();

    const recorder = new MediaRecorder(stream, {
      mimeType: TYPES.find((type) => MediaRecorder.isTypeSupported(type)),
      audioBitsPerSecond: BITS_PER_SECOND,
    });
    const chunks: Blob[] = [];
    const began = performance.now();
    const passed = () => (performance.now() - began) / 1000;
    let after: After = 'keep';
    let length = 0;
    const stop = (next: After) => {
      if (recorder.state === 'inactive') return;
      after = next;
      length = passed();
      recorder.stop();
    };
    const timer = setInterval(() => {
      setSeconds(Math.floor(passed()));
      if (passed() >= MAX_SECONDS) stop('keep');
    }, 200);
    recorder.ondataavailable = ({ data }) => chunks.push(data);
    // Also comes by itself when the microphone is unplugged.
    recorder.onstop = () => {
      clearInterval(timer);
      release();
      stopNow.current = null;
      setSeconds(null);
      const blob = new Blob(chunks, { type: recorder.mimeType });
      if (after === 'drop' || !blob.size) return;
      done.current(
        {
          blob,
          preview: URL.createObjectURL(blob),
          seconds: Math.min(
            MAX_SECONDS,
            Math.max(1, Math.round(length || passed())),
          ),
        },
        after,
      );
    };
    recorder.start();
    stopNow.current = stop;
    setStarting(false);
    setSeconds(0);
  };

  return {
    seconds,
    start,
    starting,
    stop: (after: After) => {
      if (stopNow.current) return stopNow.current(after);
      tries.current++;
      setStarting(false);
    },
  };
}
