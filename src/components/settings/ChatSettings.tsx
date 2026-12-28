import { useState } from 'react';
import { useChoice } from '../../lib/choices';
import { CTRL } from '../../lib/keys';
import Dialog from '../Dialog';
import EmojiChoice from '../EmojiChoice';
import { ChoiceSwitch, Section } from './Parts';

/** How writing works, and what your list shows. */
export default function ChatSettings() {
  return (
    <>
      <Section title="Writing">
        <ChoiceSwitch
          name="enterSends"
          title="Send with the Enter key"
          text={`If this is off, Enter makes a new line. ${CTRL} and Enter always sends your message.`}
        />
        <QuickEmoji />
      </Section>
      <Section title="Your chat list">
        <ChoiceSwitch
          name="previews"
          title="Show the last message of each chat"
          text="Turn this off if others can see your screen. The list then shows no text."
        />
        <ChoiceSwitch
          name="statusStrip"
          title="Show statuses above your chats"
          text="You can always find them under “Status” too."
        />
      </Section>
    </>
  );
}

/** The emoji you can react with in one press. */
function QuickEmoji() {
  const [quick, setQuick] = useChoice('quick');
  /** Which of them is being changed. */
  const [place, setPlace] = useState<number | null>(null);
  const all = quick.split(' ');
  const pick = (emoji: string) => {
    if (place === null) return;
    const next = [...all];
    // One that is there already changes places, so that none is there twice.
    const other = next.indexOf(emoji);
    if (other >= 0) next[other] = next[place]!;
    next[place] = emoji;
    setQuick(next.join(' '));
    setPlace(null);
  };
  return (
    <div>
      <h3 className="font-semibold">Emojis for quick reactions</h3>
      <p className="text-soft mt-1 text-sm">
        Press one to change it. You find them in the menu of every message.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {all.map((emoji, at) => (
          <button
            key={emoji}
            className="bg-field hover:bg-tint grid size-12 place-items-center rounded-xl text-2xl transition-colors"
            aria-label={`Change ${emoji}`}
            data-tip="Change"
            onClick={() => setPlace(at)}
          >
            {emoji}
          </button>
        ))}
      </div>
      {place !== null && (
        <Dialog
          title={`Instead of ${all[place]}`}
          onClose={() => setPlace(null)}
        >
          <div className="flex justify-center">
            <EmojiChoice onPick={pick} />
          </div>
        </Dialog>
      )}
    </div>
  );
}
