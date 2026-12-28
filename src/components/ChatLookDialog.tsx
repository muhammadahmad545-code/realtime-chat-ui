import { titleOf } from '../lib/messages';
import { BACKDROPS, COLOURS } from '../lib/theme';
import type { RoomDetails, RoomSummary } from '../lib/types';
import { useChoices } from '../lib/useNotify';
import Choices, { backdropSample, colourSample } from './Choices';
import Dialog from './Dialog';

const USUAL = { '': 'As usual' };

/** A colour and background for one chat. It changes at once, behind the dialog too. */
export default function ChatLookDialog({
  room,
  onClose,
}: {
  room: RoomDetails | RoomSummary;
  onClose: () => void;
}) {
  const { mine, save } = useChoices(room);
  return (
    <Dialog title="Colour and background" onClose={onClose}>
      <p className="text-soft mb-5">
        Only for {titleOf(room)}, and only you see it.
      </p>
      <div className="space-y-6">
        <Choices
          legend="Colour"
          name="chat-colour"
          names={{ ...USUAL, ...COLOURS }}
          chosen={mine.colour as ''}
          sample={colourSample}
          onChoose={(colour) => void save({ colour })}
        />
        <Choices
          legend="Background"
          name="chat-backdrop"
          names={{ ...USUAL, ...BACKDROPS }}
          chosen={mine.backdrop as ''}
          sample={backdropSample}
          onChoose={(backdrop) => void save({ backdrop })}
        />
      </div>
    </Dialog>
  );
}
