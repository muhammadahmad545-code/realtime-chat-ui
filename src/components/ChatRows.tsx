import {
  Archive,
  Bell,
  BellOff,
  ChevronRight,
  Heart,
  ImageIcon,
  Mail,
  Pin,
  Search,
  Star,
  type LucideIcon,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { imageUrl } from '../lib/api';
import type { Message, RoomDetails } from '../lib/types';
import { useListActions } from '../lib/useListActions';
import { useLoad } from '../lib/useLoad';
import { useMine, useNotify } from '../lib/useNotify';
import MuteDialog, { notifyText } from './MuteDialog';
import type { PanelName } from './RoomPanel';

const ROW =
  'hover:bg-field flex min-h-12 w-full items-center gap-3.5 px-4 py-2 text-left font-medium transition-colors';

/** Rows that belong together, with a line around them. */
export const Rows = ({ children }: { children: ReactNode }) => (
  <div className="border-line divide-line divide-y overflow-hidden rounded-2xl border">
    {children}
  </div>
);

/** Leads to another part of the info. */
export function Row({
  Icon,
  text,
  note,
  danger,
  leads = true,
  onClick,
  children,
}: {
  Icon: LucideIcon;
  text: string;
  /** What is chosen now. */
  note?: string;
  danger?: boolean;
  /** Shows an arrow. */
  leads?: boolean;
  onClick: () => void;
  children?: ReactNode;
}) {
  return (
    <button
      className={`${ROW} ${danger ? 'text-danger' : ''}`}
      onClick={onClick}
    >
      <Icon size={20} aria-hidden="true" className="shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block">{text}</span>
        {note && <span className="text-soft block text-sm">{note}</span>}
        {children}
      </span>
      {leads && (
        <ChevronRight
          size={18}
          aria-hidden="true"
          className="text-soft shrink-0"
        />
      )}
    </button>
  );
}

export function Switch({
  Icon,
  text,
  on,
  onChange,
}: {
  Icon: LucideIcon;
  text: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <label className={`${ROW} relative cursor-pointer`}>
      <Icon size={20} aria-hidden="true" className="shrink-0" />
      <span className="flex-1">{text}</span>
      <input
        type="checkbox"
        role="switch"
        className="peer sr-only"
        checked={on}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span aria-hidden="true" className="switch" />
    </label>
  );
}

/** What was sent and found, for groups and for conversations with one person. */
export function ContentRows({
  room,
  onPanel,
}: {
  room: RoomDetails;
  onPanel: (panel: PanelName) => void;
}) {
  const { data } = useLoad<{ messages: Message[] }>(
    `/rooms/${room.name}/shared?kind=pictures`,
    { events: ['message', 'message:update', 'messages:gone'] },
  );
  const pictures = data?.messages.slice(0, 4) ?? [];
  return (
    <Rows>
      <Row
        Icon={ImageIcon}
        text="Media, links and documents"
        onClick={() => onPanel('shared')}
      >
        {pictures.length > 0 && (
          <span aria-hidden="true" className="mt-2 flex gap-1.5">
            {pictures.map((message) => (
              <img
                key={message._id}
                src={imageUrl(message.image!.id)}
                alt=""
                loading="lazy"
                className="bg-field size-14 rounded-lg object-cover"
              />
            ))}
          </span>
        )}
      </Row>
      <Row
        Icon={Star}
        text="Starred messages"
        onClick={() => onPanel('starred')}
      />
      <Row Icon={Pin} text="Pinned messages" onClick={() => onPanel('pins')} />
      <Row
        Icon={Search}
        text="Search in this chat"
        onClick={() => onPanel('search')}
      />
    </Rows>
  );
}

/** Your own choices for a chat. Nobody else sees them. */
export function ChoiceRows({ room }: { room: RoomDetails }) {
  const { favourite, keepOnTop, archive, markUnread } = useListActions();
  const { notify, quietUntil } = useNotify(room);
  const [muting, setMuting] = useState(false);
  const mine = useMine(room);
  return (
    <Rows>
      <Row
        Icon={notify === 'off' ? BellOff : Bell}
        text="Mute notifications"
        note={notifyText(notify, quietUntil)}
        onClick={() => setMuting(true)}
      />
      <Switch
        Icon={Heart}
        text="Favourite"
        on={mine.favourite}
        onChange={(on) => void favourite(room, on)}
      />
      <Switch
        Icon={Pin}
        text="Keep at the top of my chats"
        on={mine.top}
        onChange={(on) => void keepOnTop(room, on)}
      />
      <Switch
        Icon={Archive}
        text="Archive"
        on={mine.archived}
        onChange={(on) => void archive(room, on)}
      />
      {mine.listed && (
        <Row
          Icon={Mail}
          text="Mark as unread"
          leads={false}
          onClick={() => void markUnread(room)}
        />
      )}
      {muting && <MuteDialog room={room} onClose={() => setMuting(false)} />}
    </Rows>
  );
}
