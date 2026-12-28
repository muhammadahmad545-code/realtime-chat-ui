/** How messages look, before and after the server has them. */

export const bubble = (mine: boolean, last: boolean) =>
  `bubble max-w-full overflow-hidden ${
    mine
      ? `bubble-mine ${last ? 'rounded-br-(--corner-end)' : ''}`
      : `bubble-theirs ${last ? 'rounded-bl-(--corner-end)' : ''}`
  }`;
export const TEXT = 'px-3.5 py-2 wrap-anywhere whitespace-pre-wrap';
/** The text is what a poll, an event or a checklist is called. */
export const NAME = 'pb-1 font-semibold';

/** Reserves the right space before the picture loads, so the page does not jump. */
export function frame(width = 320, height = 240) {
  const scale = Math.min(1, 320 / width, 360 / height);
  return {
    width: Math.max(80, width * scale),
    aspectRatio: `${width} / ${height}`,
  };
}

/** Around what a message answers. */
export const answered = (onBubble: boolean) =>
  `mx-2 mt-2 block max-w-[calc(100%-1rem)] rounded-lg border-l-3 px-2.5 py-1 text-left text-sm ${onBubble ? 'border-white/60 bg-white/12' : 'border-brand bg-field'}`;
