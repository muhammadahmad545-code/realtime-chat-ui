const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent);
/** What the keys are called on this device. */
export const CTRL = isMac ? '⌘' : 'Ctrl';
export const ALT = isMac ? '⌥' : 'Alt';
