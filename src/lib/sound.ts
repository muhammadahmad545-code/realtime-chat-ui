import { choiceOf } from './choices';
import {
  MADE,
  RINGS,
  SENT,
  SOUNDS,
  WAITING,
  type Ringtone,
  type Sound,
  type SoundName,
} from './sounds';

/** Of many messages at once, or in several tabs, only the first is heard. */
const QUIET_MS = 1000;
/** At the usual volume, which is half of the most. */
const LOUD = 0.12;
const RING_LOUD = 0.16;
const LONG = 0.35;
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

/** Notes made here instead of loading a file. Returns a way to end them early. */
function play(audio: AudioContext, sound: Sound, loud = LOUD): () => void {
  const { tune, wave = 'sine', long = LONG, slide = 1 } = sound;
  const all = audio.createGain();
  all.gain.value = (choiceOf('volume') / 50) * loud * (sound.loud ?? 1);
  all.connect(audio.destination);
  for (const [pitch, start] of tune) {
    const at = audio.currentTime + start;
    const note = audio.createOscillator();
    const volume = audio.createGain();
    note.type = wave;
    note.frequency.setValueAtTime(pitch, at);
    note.frequency.exponentialRampToValueAtTime(pitch * slide, at + long);
    volume.gain.setValueAtTime(0, at);
    volume.gain.linearRampToValueAtTime(1, at + Math.min(0.015, long / 4));
    volume.gain.exponentialRampToValueAtTime(0.01, at + long);
    volume.gain.linearRampToValueAtTime(0, at + long + 0.04);
    note.connect(volume).connect(all);
    note.start(at);
    note.stop(at + long + 0.05);
  }
  return () => all.disconnect();
}

/** Plays it in only one of several open tabs. */
async function playOnce(
  sound: Sound,
  loud: number,
  quietFor: number,
  onPlay?: (stop: () => void) => void,
) {
  // First of all: a tab that must be silent may not keep the others quiet.
  const audio = await audible();
  if (!audio) return;
  const once = async (free: unknown) => {
    if (!free) return;
    const stop = play(audio, sound, loud);
    onPlay?.(stop);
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
export function startRinging(kind: 'incoming' | 'outgoing'): () => void {
  let on = true;
  let stop = () => {};
  const incoming = kind === 'incoming';
  const every = incoming ? 2400 : 3000;
  const ring = async () => {
    while (on) {
      const next = wait(every);
      const ringtone = choiceOf('ringtone');
      const sound = !incoming
        ? WAITING
        : ringtone !== 'silent' && RINGS[ringtone];
      // Phones without sound at least shake.
      if (incoming) navigator.vibrate?.([300, 150, 300]);
      if (sound) {
        await playOnce(sound, RING_LOUD, every - 100, (end) => {
          // It may have been answered while the browser got ready.
          if (on) stop = end;
          else end();
        }).catch(() => {});
      }
      await next;
    }
  };
  void ring();
  return () => {
    on = false;
    stop();
    if (incoming) navigator.vibrate?.(0);
  };
}

/** Says that something new has come in, if this person wants to hear it. */
export function chime(mention = false, ofChat = '') {
  if (choiceOf('vibrate')) navigator.vibrate?.(80);
  if (!choiceOf('sound')) return;
  const forMentions = choiceOf('mentionTune');
  const own = Object.hasOwn(SOUNDS, ofChat) && (ofChat as SoundName);
  const name =
    mention && forMentions !== 'same' ? forMentions : own || choiceOf('tune');
  // A browser without sound still shows the message.
  playOnce(MADE[name], LOUD, QUIET_MS).catch(() => {});
}

/** The one that is being tried out. */
let trying = () => {};
function tryOut(sound: Sound, loud: number) {
  trying();
  trying = () => {};
  audible()
    .then((audio) => {
      if (!audio) return;
      trying();
      trying = play(audio, sound, loud);
    })
    .catch(() => {});
}
/** So that you know what you choose. */
export const trySound = (name: SoundName) => tryOut(MADE[name], LOUD);
export const tryRingtone = (name: Ringtone) =>
  name === 'silent' ? trying() : tryOut(RINGS[name], RING_LOUD);
export const trySent = () => tryOut(SENT, LOUD);

/** Your message is on its way. */
export function whoosh() {
  if (choiceOf('sendSound')) trySent();
}

/** Only where it can really shake: computers have it too, without doing anything. */
export const canVibrate = () =>
  'vibrate' in navigator && matchMedia('(pointer: coarse)').matches;
