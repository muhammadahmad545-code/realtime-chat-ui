import EmojiPicker, { EmojiStyle, Theme } from 'emoji-picker-react';

// Always the same list. With a new one the picker starts over and forgets what was typed.
const NO_OWN_EMOJI: [] = [];

/** In its own file so its large emoji list only loads when it is first opened. */
export default function EmojiPanel({
  onPick,
}: {
  onPick: (emoji: string) => void;
}) {
  const dark = document.documentElement.classList.contains('dark');
  return (
    <EmojiPicker
      onEmojiClick={({ emoji }) => onPick(emoji)}
      // The device's own emoji: nothing is fetched from another website.
      emojiStyle={EmojiStyle.NATIVE}
      theme={dark ? Theme.DARK : Theme.LIGHT}
      width="min(20rem, calc(100vw - 1.5rem))"
      height="min(24rem, 55dvh)"
      previewConfig={{ showPreview: false }}
      skinTonesDisabled
      customEmojis={NO_OWN_EMOJI}
    />
  );
}
