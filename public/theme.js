/* global localStorage, matchMedia, document, window */
// Runs before the first paint, so dark mode never flashes white. Afterwards it follows
// the device, and a choice made in another tab. What can be chosen is in
// src/lib/choices.ts, which calls it again after every choice.
(() => {
  const isDark = matchMedia('(prefers-color-scheme: dark)');
  const isCalm = matchMedia('(prefers-reduced-motion: reduce)');
  const USUAL = {
    colour: 'petrol',
    backdrop: 'glow',
    size: 'normal',
    letters: 'usual',
    shape: 'usual',
    space: 'usual',
  };
  const stored = (part) => {
    try {
      return localStorage.getItem(`realtime-chat.${part}`);
    } catch {
      // Storage can be blocked. The device decides then.
      return null;
    }
  };
  const show = (read) => {
    const { classList, dataset, style } = document.documentElement;
    const theme = read('theme');
    const black = theme === 'black';
    const dark = theme === 'dark' || (theme !== 'light' && isDark.matches);
    classList.toggle('dark', dark || black);
    classList.toggle('black', black);
    for (const part of Object.keys(USUAL)) {
      dataset[part] = read(part) ?? USUAL[part];
    }
    const calm = read('movement') === 'off' || isCalm.matches;
    dataset.movement = calm ? 'less' : 'usual';
    style.setProperty('--own-hue', read('hue') ?? '200');
    const photo = read('photo');
    if (photo?.startsWith('data:image/')) {
      style.setProperty('--photo', `url("${photo}")`);
      style.setProperty('--photo-clear', `${read('clear') ?? 60}%`);
    } else {
      style.removeProperty('--photo');
      if (dataset.backdrop === 'photo') dataset.backdrop = USUAL.backdrop;
    }
  };
  /** The page knows more than the storage when that is blocked or full. */
  let read = stored;
  const again = () => show(read);
  again();
  isDark.addEventListener('change', again);
  isCalm.addEventListener('change', again);
  window.addEventListener('storage', again);
  window.showLook = (next) => {
    read = next;
    again();
  };
})();
