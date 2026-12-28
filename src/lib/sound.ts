import { store } from './store';

const KEY = 'realtime-chat.sound';
export const soundOn = () => store.get(KEY) === 'on';

/** Of many messages at once, or in several tabs, only the first is heard. */
const QUIET_MS = 1000;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

let audio: AudioContext | null = null;

/**
 * Until someone has pressed something on the page, browsers keep it silent. Notes from
 * that time would all be heard together later.
 */
async function audible(): Promise<AudioContext | null> {
  audio ??= new AudioContext();
  if (audio.state !== 'running') {
    await Promise.race([audio.resume(), wait(200)]);
  }
  return (audio.state as string) === 'running' ? audio : null;
}

/** When each note comes, and how high it is. */
type Tune = readonly (readonly [pitch: number, start: number])[];
const NEW: Tune = [
  [587, 0],
  [880, 0.11],
];
const RINGS = {
  /** Someone calls you. */
  incoming: {
    tune: [
      [659, 0],
      [784, 0.18],
      [988, 0.36],
      [784, 0.72],
      [988, 0.9],
    ] as Tune,
    loud: 0.16,
    every: 2400,
  },
  /** You wait for an answer. */
  outgoing: {
    tune: [
      [440, 0],
      [440, 0.5],
    ] as Tune,
    loud: 0.05,
    every: 3000,
  },
};

/** Soft notes, made here instead of loading a file. */
function play(audio: AudioContext, tune: Tune, loud = 0.12) {
  const { currentTime: now } = audio;
  for (const [pitch, start] of tune) {
    const note = audio.createOscillator();
    const volume = audio.createGain();
    note.frequency.value = pitch;
    volume.gain.setValueAtTime(0, now + start);
    volume.gain.linearRampToValueAtTime(loud, now + start + 0.015);
    volume.gain.exponentialRampToValueAtTime(0.001, now + start + 0.35);
    note.connect(volume).connect(audio.destination);
    note.start(now + start);
    note.stop(now + start + 0.4);
  }
}

/** Plays it in only one of several open tabs. */
async function playOnce(tune: Tune, loud: number, quietFor: number) {
  // First of all: a tab that must be silent may not keep the others quiet.
  const audio = await audible();
  if (!audio) return;
  const once = async (free: unknown) => {
    if (!free) return;
    play(audio, tune, loud);
    await wait(quietFor);
  };
  if (!navigator.locks) return once(true);
  await navigator.locks.request(
    'realtime-chat.sound',
    { ifAvailable: true },
    once,
  );
}

/** Rings until the returned function is called. */
export function startRinging(kind: keyof typeof RINGS): () => void {
  let on = true;
  const { tune, loud, every } = RINGS[kind];
  const ring = async () => {
    while (on) {
      const next = wait(every);
      // Phones without sound at least shake.
      if (kind === 'incoming') navigator.vibrate?.([300, 150, 300]);
      await playOnce(tune, loud, every - 100).catch(() => {});
      await next;
    }
  };
  void ring();
  return () => {
    on = false;
    if (kind === 'incoming') navigator.vibrate?.(0);
  };
}

/** Says that something new has come in, if this person wants to hear it. */
export function chime() {
  // A browser without sound still shows the message.
  if (soundOn()) playOnce(NEW, 0.12, QUIET_MS).catch(() => {});
}

/** Turning it on plays it once, so you know what it sounds like. */
export function setSound(on: boolean) {
  if (on) store.set(KEY, 'on');
  else store.remove(KEY);
  chime();
}
