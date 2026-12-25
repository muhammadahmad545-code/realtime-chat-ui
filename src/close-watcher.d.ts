/** The back button of a phone, in browsers that have it. TypeScript does not know it yet. */
interface CloseWatcher {
  onclose: (() => void) | null;
  destroy(): void;
}
interface Window {
  CloseWatcher?: new () => CloseWatcher;
}
