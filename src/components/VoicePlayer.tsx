import { Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { duration } from '../lib/dates';

const SPEEDS = [1, 1.5, 2];
/** Only one plays at a time. */
let playing: HTMLAudioElement | null = null;

/** Plays a voice message. The colours come from the bubble around it. */
export default function VoicePlayer({
  src,
  seconds,
  label,
}: {
  src: string;
  seconds: number;
  /** For screen readers, like "voice message from Ann". */
  label: string;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [on, setOn] = useState(false);
  const [at, setAt] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [failed, setFailed] = useState(false);

  // Follows the sound more smoothly than the browser's own events, 4 times a second.
  useEffect(() => {
    if (!on) return;
    let frame = 0;
    const follow = () => {
      setAt(audio.current?.currentTime ?? 0);
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [on]);

  const toggle = () => {
    const sound = audio.current!;
    if (!sound.paused) return sound.pause();
    if (playing !== sound) playing?.pause();
    playing = sound;
    setFailed(false);
    sound.playbackRate = speed;
    sound.play().catch((error: Error) => {
      // "Abort" only means it was stopped again very quickly.
      if (error.name !== 'AbortError') setFailed(true);
    });
  };
  const faster = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]!;
    setSpeed(next);
    audio.current!.playbackRate = next;
  };

  const position = Math.min(at, seconds);
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-2">
        <audio
          ref={audio}
          src={src}
          preload="none"
          onPlay={() => setOn(true)}
          onPause={() => setOn(false)}
          onEnded={() => {
            setOn(false);
            setAt(0);
          }}
        />
        <button
          type="button"
          className="grid size-10 shrink-0 place-items-center rounded-full bg-current/15"
          onClick={toggle}
          aria-label={`${on ? 'Pause' : 'Play'} ${label}`}
        >
          {on ? (
            <Pause size={18} fill="currentColor" />
          ) : (
            <Play size={18} fill="currentColor" className="ml-0.5" />
          )}
        </button>
        <input
          type="range"
          className="slider w-36 min-w-0 flex-1"
          style={{ '--at': `${(position / seconds) * 100}%` } as CSSProperties}
          min={0}
          max={seconds}
          step={0.1}
          value={position}
          aria-label={`Position in ${label}`}
          aria-valuetext={`${duration(position)} of ${duration(seconds)}`}
          onChange={({ target }) => {
            audio.current!.currentTime = Number(target.value);
            setAt(Number(target.value));
          }}
        />
        <span className="w-9 shrink-0 text-right text-sm tabular-nums">
          {duration(on || at ? position : seconds)}
        </span>
        <button
          type="button"
          className="min-h-8 w-10 shrink-0 rounded-full bg-current/15 text-xs font-bold tabular-nums"
          onClick={faster}
          aria-label={`Speed ${speed}`}
        >
          {speed}×
        </button>
      </div>
      {failed && (
        <p role="alert" className="mt-1 text-sm">
          This could not be played. Check your connection and try again.
        </p>
      )}
    </div>
  );
}
