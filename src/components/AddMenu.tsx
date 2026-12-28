import {
  Brush,
  CalendarDays,
  ChartBarBig,
  Clock,
  Contact,
  FileText,
  Gamepad2,
  ImagePlus,
  ListChecks,
  MapPin,
  ReceiptText,
} from 'lucide-react';
import type { Made } from './MakeDialog';
import Menu, { MenuItem, MenuLine } from './Menu';

/** Everything that a message can be besides text. */
export default function AddMenu({
  at,
  withBill,
  withGame,
  onClose,
  onDocument,
  onPictures,
  onDraw,
  onMake,
  onLater,
}: {
  /** The place of the button that opened it. */
  at: DOMRect;
  withBill: boolean;
  withGame: boolean;
  onClose: () => void;
  onDocument: () => void;
  onPictures: () => void;
  onDraw: () => void;
  onMake: (what: Made) => void;
  onLater: () => void;
}) {
  return (
    <Menu title="Add to your message" at={at} shift={0} onClose={onClose}>
      <MenuItem Icon={FileText} onClick={onDocument}>
        Document
      </MenuItem>
      <MenuItem Icon={ImagePlus} onClick={onPictures}>
        Pictures
      </MenuItem>
      <MenuItem Icon={Brush} onClick={onDraw}>
        Drawing
      </MenuItem>
      <MenuLine />
      <MenuItem Icon={ListChecks} onClick={() => onMake('list')}>
        Checklist
      </MenuItem>
      <MenuItem Icon={ChartBarBig} onClick={() => onMake('poll')}>
        Poll
      </MenuItem>
      <MenuItem Icon={CalendarDays} onClick={() => onMake('event')}>
        Event
      </MenuItem>
      <MenuItem Icon={MapPin} onClick={() => onMake('location')}>
        Location
      </MenuItem>
      <MenuItem Icon={Contact} onClick={() => onMake('contact')}>
        Contact
      </MenuItem>
      {withBill && (
        <MenuItem Icon={ReceiptText} onClick={() => onMake('bill')}>
          Split a bill
        </MenuItem>
      )}
      {withGame && (
        <MenuItem Icon={Gamepad2} onClick={() => onMake('game')}>
          Game
        </MenuItem>
      )}
      <MenuLine />
      <MenuItem Icon={Clock} onClick={onLater}>
        Send later
      </MenuItem>
    </Menu>
  );
}
