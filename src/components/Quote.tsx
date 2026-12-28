import {
  CalendarDays,
  ChartBarBig,
  CircleDashed,
  Contact,
  FileText,
  Gamepad2,
  ImageIcon,
  ListChecks,
  MapPin,
  Mic,
  Phone,
  ReceiptText,
  Sticker as StickerIcon,
  type LucideIcon,
} from 'lucide-react';
import { plainText } from '../lib/messages';
import type { AboutStatus, Quote } from '../lib/types';

/** The beginning of the message that this one answers. */
export function QuoteText({ quote }: { quote: Quote }) {
  const kinds: [boolean, LucideIcon, string][] = [
    [quote.hasImage, ImageIcon, 'Picture'],
    [quote.once, ImageIcon, 'One-time picture'],
    [quote.hasGame, Gamepad2, 'Game'],
    [quote.hasBill, ReceiptText, 'Bill'],
    [quote.hasVoice, Mic, 'Voice message'],
    [quote.hasPoll, ChartBarBig, 'Poll'],
    [quote.hasEvent, CalendarDays, 'Event'],
    [quote.hasList, ListChecks, 'Checklist'],
    [quote.hasLocation, MapPin, 'Location'],
    [quote.hasContact, Contact, 'Contact'],
    [quote.hasCall, Phone, 'Call'],
    [!!quote.file, FileText, quote.file ?? ''],
    [quote.hasSticker, StickerIcon, 'Sticker'],
  ];
  const [, Icon, instead] = kinds.find(([is]) => is) ?? [];
  return (
    <>
      <span className="block truncate font-semibold">{quote.name}</span>
      <span className="flex items-center gap-1.5">
        {Icon && <Icon size={14} className="shrink-0" aria-hidden="true" />}
        <span className="truncate">
          {quote.deleted
            ? 'Deleted message'
            : plainText(quote.content) || instead}
        </span>
      </span>
    </>
  );
}

/** The beginning of the status that a message answers. */
export function StatusQuote({
  about,
  whose,
}: {
  about: AboutStatus;
  /** "Your status" */
  whose: string;
}) {
  return (
    <>
      <span className="flex items-center gap-1.5 font-semibold">
        <CircleDashed size={14} aria-hidden="true" className="shrink-0" />
        {whose}
      </span>
      <span dir="auto" className="line-clamp-2 wrap-anywhere">
        {about.text ? plainText(about.text) : 'Picture'}
      </span>
    </>
  );
}
