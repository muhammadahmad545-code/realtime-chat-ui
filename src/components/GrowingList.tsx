import type { KeyboardEvent } from 'react';

/** Text fields under each other. There is always an empty one to go on with. */
export default function GrowingList({
  legend,
  each,
  hint,
  lines,
  most,
  maxLength,
  onChange,
}: {
  legend: string;
  /** What one of them is called: "Answer" gives "Answer 1". */
  each: string;
  hint: (at: number) => string;
  lines: string[];
  most: number;
  maxLength: number;
  onChange: (change: (old: string[]) => string[]) => void;
}) {
  const write = (at: number, text: string) =>
    onChange((old) => {
      const next = old.with(at, text);
      return next.at(-1)!.trim() && next.length < most ? [...next, ''] : next;
    });
  /** Enter goes on to the next one, as on paper. */
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const { currentTarget: field, nativeEvent } = event;
    if (event.key !== 'Enter' || nativeEvent.isComposing) return;
    const next = field.nextElementSibling;
    if (!field.value.trim() || !(next instanceof HTMLInputElement)) return;
    event.preventDefault();
    next.focus();
  };
  return (
    <fieldset>
      <legend className="label">{legend}</legend>
      <div className="space-y-2">
        {lines.map((text, i) => (
          <input
            key={i}
            className="field"
            dir="auto"
            value={text}
            onChange={(event) => write(i, event.target.value)}
            onKeyDown={onKeyDown}
            placeholder={hint(i)}
            aria-label={`${each} ${i + 1}`}
            maxLength={maxLength}
            autoComplete="off"
          />
        ))}
      </div>
    </fieldset>
  );
}
