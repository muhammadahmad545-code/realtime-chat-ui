/** Two presses that are closer together than this were meant as one. */
const DOUBLE_PRESS_MS = 600;
let sentAt = -Infinity;

/** A moment later another button is where "Send" was. */
export const rememberSent = () => {
  sentAt = performance.now();
};
export const hasJustSent = () => performance.now() - sentAt < DOUBLE_PRESS_MS;
