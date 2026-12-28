/* global localStorage, matchMedia, document, window */
// Runs before the first paint, so dark mode never flashes white. Afterwards it follows
// the device, and a choice made in another tab.
(() => {
  const device = matchMedia('(prefers-color-scheme: dark)');
  const saved = (part) => {
    try {
      return localStorage.getItem(`realtime-chat.${part}`);
    } catch {
      // Storage can be blocked. The device decides then.
      return null;
    }
  };
  const apply = () => {
    const root = document.documentElement;
    const theme = saved('theme');
    root.classList.toggle('dark', theme ? theme === 'dark' : device.matches);
    root.dataset.colour = saved('colour') ?? 'petrol';
    root.dataset.backdrop = saved('backdrop') ?? 'plain';
    root.dataset.size = saved('size') ?? 'normal';
  };
  apply();
  device.addEventListener('change', apply);
  window.addEventListener('storage', apply);
})();
