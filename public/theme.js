/* global localStorage, matchMedia, document, window */
// Runs before the first paint, so dark mode never flashes white. Afterwards it follows
// the device, and a choice made in another tab.
(() => {
  const device = matchMedia('(prefers-color-scheme: dark)');
  const apply = () => {
    let saved = null;
    try {
      saved = localStorage.getItem('realtime-chat.theme');
    } catch {
      // Storage can be blocked. The device decides then.
    }
    const dark = saved ? saved === 'dark' : device.matches;
    document.documentElement.classList.toggle('dark', dark);
  };
  apply();
  device.addEventListener('change', apply);
  window.addEventListener('storage', apply);
})();
