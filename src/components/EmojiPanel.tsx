import EmojiPicker, {
  EmojiStyle,
  Theme,
  type EmojiClickData,
} from 'emoji-picker-react';

/** In its own file so its large emoji list only loads when it is first opened. */
export default function EmojiPanel({
  onPick,
}: {
  onPick: (emoji: EmojiClickData) => void;
}) {
  const dark = document.documentElement.classList.contains('dark');
  return (
    <EmojiPicker
      onEmojiClick={onPick}
      // The device's own emoji: nothing is fetched from another website.
      emojiStyle={EmojiStyle.NATIVE}
      theme={dark ? Theme.DARK : Theme.LIGHT}
      width="min(20rem, calc(100vw - 1.5rem))"
      height="min(24rem, 55dvh)"
      previewConfig={{ showPreview: false }}
      skinTonesDisabled
    />
  );
}
