import { Bold, Code, Italic, Strikethrough } from 'lucide-react';

const STYLES = [
  ['*', 'Bold', Bold],
  ['_', 'Italic', Italic],
  ['~', 'Crossed out', Strikethrough],
  ['`', 'Code', Code],
] as const;

/** Above selected text: bold, italic, crossed out or code. */
export default function StyleBar({
  onStyle,
}: {
  /** With the sign that stands around such text. */
  onStyle: (mark: string) => void;
}) {
  return (
    <div
      role="toolbar"
      aria-label="Text style"
      className="float absolute bottom-full left-3 z-20 mb-1 flex rounded-xl border p-1 sm:left-5"
    >
      {STYLES.map(([mark, name, Icon]) => (
        <button
          key={name}
          type="button"
          // The keyboard has Ctrl+B and Ctrl+I, or the signs themselves.
          tabIndex={-1}
          className="hover:bg-field grid size-10 place-items-center rounded-lg"
          aria-label={name}
          data-tip={`${name}: ${mark}text${mark}`}
          // The text must stay selected.
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => onStyle(mark)}
        >
          <Icon size={18} />
        </button>
      ))}
    </div>
  );
}
