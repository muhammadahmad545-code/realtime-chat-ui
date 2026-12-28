import { useCallback, useSyncExternalStore } from 'react';
import { RINGTONES, SOUNDS } from './sounds';
import { store } from './store';
import {
  BACKDROPS,
  CLOCKS,
  COLOURS,
  LETTERS,
  SHAPES,
  SIZES,
  SPACES,
  THEMES,
} from './theme';

/** Without a choice it is the usual one. Whatever else is stored there does not count. */
interface Kind<T> {
  usual: () => T;
  /** It is not the same on every device, so every choice is stored. */
  differs?: true;
  read: (text: string) => T | undefined;
}
const oneOf = <T extends string>(
  usual: NoInfer<T>,
  names: Record<T, string>,
): Kind<T> => ({
  usual: () => usual,
  read: (text) => (Object.hasOwn(names, text) ? (text as T) : undefined),
});
const between = (usual: number, least: number, most: number): Kind<number> => ({
  usual: () => usual,
  read: (text) => {
    const number = Number(text);
    return number >= least && number <= most ? number : undefined;
  },
});
const onOff = (usual: () => boolean): Kind<boolean> => ({
  usual,
  read: (text) => (text === 'on' ? true : text === 'off' ? false : undefined),
});
const yes = () => true;
const no = () => false;

export const HOW_MANY_QUICK = 6;

/** Everything that people can choose on a device. It is only stored there. */
const KINDS = {
  theme: oneOf('system', THEMES),
  colour: oneOf('petrol', { ...COLOURS, own: '' }),
  /** Of your own colour, in degrees around the colour wheel. */
  hue: between(200, 0, 360),
  backdrop: oneOf('glow', { ...BACKDROPS, photo: '' }),
  /** Your own background, as a data address. */
  photo: {
    usual: () => '',
    read: (text) => (text.startsWith('data:image/') ? text : undefined),
  } as Kind<string>,
  /** How much of it can be seen, in percent. */
  clear: between(60, 10, 100),
  size: oneOf('normal', SIZES),
  letters: oneOf('usual', LETTERS),
  shape: oneOf('usual', SHAPES),
  space: oneOf('usual', SPACES),
  movement: onOff(yes),
  clock: oneOf('device', CLOCKS),

  sound: onOff(no),
  /** In percent. */
  volume: between(50, 10, 100),
  tune: oneOf('usual', SOUNDS),
  mentionTune: oneOf('same', { same: '', ...SOUNDS }),
  sendSound: onOff(no),
  vibrate: onOff(no),
  ringtone: oneOf('usual', RINGTONES),
  hideText: onOff(no),

  /** On a touch keyboard, Enter makes a new line unless you want it otherwise. */
  enterSends: {
    ...onOff(() => matchMedia('(pointer: fine)').matches),
    differs: true,
  } as Kind<boolean>,
  /** The emoji you react with, with spaces between them. */
  quick: {
    usual: () => '👍 ❤️ 😂 😮 🎉 🙏',
    read: (text) =>
      new Set(text.split(' ').filter(Boolean)).size === HOW_MANY_QUICK
        ? text
        : undefined,
  } as Kind<string>,
  statusStrip: onOff(yes),
  previews: onOff(yes),
};
export type Choice = keyof typeof KINDS;
export type Chosen<Name extends Choice> = ReturnType<
  (typeof KINDS)[Name]['usual']
>;

const PREFIX = 'realtime-chat.';
const toText = (value: string | number | boolean) =>
  typeof value === 'boolean' ? (value ? 'on' : 'off') : String(value);

export function choiceOf<Name extends Choice>(name: Name): Chosen<Name> {
  const kind = KINDS[name] as unknown as Kind<Chosen<Name>>;
  const text = store.get(PREFIX + name);
  return (text === null ? undefined : kind.read(text)) ?? kind.usual();
}

const listeners = new Set<() => void>();
const changed = () => {
  // public/theme.js shows the look, also before the first paint.
  window.showLook?.((name) => store.get(PREFIX + name));
  listeners.forEach((listener) => listener());
};

export function choose<Name extends Choice>(name: Name, value: Chosen<Name>) {
  const kind: Kind<unknown> = KINDS[name];
  if (value === kind.usual() && !kind.differs) store.remove(PREFIX + name);
  else store.set(PREFIX + name, toText(value));
  changed();
}

/** Back to how it was in the beginning. */
export function forget(names: readonly Choice[]) {
  for (const name of names) store.remove(PREFIX + name);
  changed();
}

function listen(listener: () => void) {
  listeners.add(listener);
  // A choice in another tab counts here too.
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

/** What was chosen, and a way to change it. Shows at once wherever it is used. */
export function useChoice<Name extends Choice>(
  name: Name,
): [Chosen<Name>, (value: Chosen<Name>) => void] {
  const value = useSyncExternalStore(listen, () => choiceOf(name));
  const change = useCallback(
    (next: Chosen<Name>) => choose(name, next),
    [name],
  );
  return [value, change];
}

/** Has any of these been changed? */
export const useIsChanged = (names: readonly Choice[]) =>
  useSyncExternalStore(listen, () =>
    names.some((name) => choiceOf(name) !== KINDS[name].usual()),
  );

const PHOTO_OF = 'photo-of';
export function keepPhoto(address: string, username: string) {
  store.set(PREFIX + PHOTO_OF, username);
  choose('photo', address);
  choose('backdrop', 'photo');
}
/** Whether it will still be there after this page is closed. */
export const photoIsKept = () => store.isKept(`${PREFIX}photo`);
export function removePhoto() {
  store.remove(PREFIX + PHOTO_OF);
  forget(choiceOf('backdrop') === 'photo' ? PHOTO_PARTS : ['photo', 'clear']);
}
const PHOTO_PARTS = ['photo', 'clear', 'backdrop'] as const;
/** Somebody else who signs in here must not find it. */
export function keepPhotoOnlyFor(username: string) {
  if (choiceOf('photo') && store.get(PREFIX + PHOTO_OF) !== username) {
    removePhoto();
  }
}

/** The background where a chat has nothing of its own. Without a photo there is none. */
export const usualBackdrop = () => {
  const backdrop = choiceOf('backdrop');
  return backdrop === 'photo' && !choiceOf('photo') ? 'glow' : backdrop;
};

declare global {
  interface Window {
    showLook?: (read: (part: string) => string | null) => void;
  }
}
