/* global localStorage, matchMedia, document */
// Runs before the first paint, so dark mode never flashes white.
try {
  const saved = localStorage.getItem('realtime-chat.theme');
  const dark = saved
    ? saved === 'dark'
    : matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.classList.toggle('dark', dark);
} catch {
  // Storage can be blocked. The light theme is fine then.
}
