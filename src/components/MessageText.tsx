import { splitText } from '../lib/messages';

/** A message with links and names. Nothing in it is ever treated as HTML. */
export default function MessageText({
  text,
  mentions,
  me,
}: {
  text: string;
  mentions: string[];
  me: string;
}) {
  return splitText(text, mentions).map((part, i) =>
    part.href ? (
      <a
        key={i}
        href={part.href}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="underline underline-offset-2"
      >
        {part.text}
      </a>
    ) : part.mention ? (
      <span
        key={i}
        className={
          part.mention === me
            ? 'bg-accent text-on-accent rounded px-1 font-semibold'
            : 'font-bold'
        }
      >
        {part.text}
      </span>
    ) : (
      part.text
    ),
  );
}
