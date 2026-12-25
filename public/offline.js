/* global window, fetch, setInterval */
// The chat comes back by itself with the connection. Phones often say that they are
// online a moment before anything gets through, so this looks if it really works.
const tryAgain = async () => {
  try {
    const answer = await fetch('/', { method: 'HEAD', cache: 'no-store' });
    if (answer.ok) window.location.reload();
  } catch {
    // Not yet.
  }
};
window.addEventListener('online', tryAgain);
setInterval(tryAgain, 3000);
