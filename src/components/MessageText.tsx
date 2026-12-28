import { Fragment, type ReactNode } from 'react';
import { EVERYONE, splitText, type TextPart } from '../lib/messages';

/** Longer addresses take up several lines and tell nobody anything. */
const LONG_LINK = 60;

/** A message with links, names and styles. Nothing in it is ever treated as HTML. */
export default function MessageText({
  text,
  mentions,
  me,
  onPerson,
}: {
  text: string;
  mentions: string[];
  me: string;
  onPerson: (username: string) => void;
}) {
  const show = (part: TextPart): ReactNode => {
    if (part.href) {
      const long = part.text.length > LONG_LINK;
      return (
        <a
          href={part.href}
          target="_blank"
          rel="noopener noreferrer nofollow"
          // A long address stays on one line; copying it still copies all of it.
          className={`underline underline-offset-2 ${long ? 'inline-block max-w-full truncate align-bottom' : ''}`}
          data-tip={long ? part.text : undefined}
        >
          {part.text}
        </a>
      );
    }
    if (part.mention === EVERYONE) {
      return (
        <span className="bg-accent text-on-accent rounded px-1 font-semibold">
          {part.text}
        </span>
      );
    }
    if (part.mention) {
      return (
        <button
          onClick={() => onPerson(part.mention!)}
          className={`inline select-text hover:underline ${
            part.mention === me
              ? 'bg-accent text-on-accent rounded px-1 font-semibold'
              : 'font-bold'
          }`}
        >
          {part.text}
        </button>
      );
    }
    if (part.code) {
      return (
        <code
          dir="ltr"
          className={`rounded bg-current/12 font-mono text-[0.9em] ${part.code === 'block' ? 'my-1 block px-2.5 py-1.5' : 'px-1 py-0.5'}`}
        >
          {part.text}
        </code>
      );
    }
    return part.text;
  };
  return splitText(text, mentions).map((part, i) => {
    let shown = show(part);
    if (part.strike) shown = <s>{shown}</s>;
    if (part.italic) shown = <em>{shown}</em>;
    if (part.bold) shown = <strong>{shown}</strong>;
    return <Fragment key={i}>{shown}</Fragment>;
  });
}
