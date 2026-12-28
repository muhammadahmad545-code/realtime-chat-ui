import type { ReactNode } from 'react';

/** One of a few looks, each shown with a sample of itself. */
export default function Choices<T extends string>({
  legend,
  name,
  names,
  chosen,
  sample,
  onChoose,
  onPress,
}: {
  legend: ReactNode;
  name: string;
  names: Record<T, string>;
  chosen: T;
  sample: (value: T) => ReactNode;
  onChoose: (value: T) => void;
  /** Also when it was chosen already, to hear a sound again. */
  onPress?: (value: T) => void;
}) {
  return (
    <fieldset className="flex flex-wrap gap-2">
      <legend className="label">{legend}</legend>
      {(Object.keys(names) as T[]).map((value) => (
        <label
          key={value}
          className="border-line hover:border-soft/60 has-checked:border-brand has-checked:bg-tint/50 has-focus-visible:ring-brand relative flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border-2 px-3.5 py-2 font-semibold transition-colors has-focus-visible:ring-2"
        >
          <input
            type="radio"
            name={name}
            className="sr-only"
            checked={chosen === value}
            onChange={() => onChoose(value)}
            onClick={() => onPress?.(value)}
          />
          {sample(value)}
          <span>{names[value]}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** What a colour and a background look like, next to their names. */
export const colourSample = (value: string) => (
  <span
    aria-hidden="true"
    data-colour={value || undefined}
    className="colour-sample size-6 rounded-full"
  />
);
export const backdropSample = (value: string) => (
  <span
    aria-hidden="true"
    data-backdrop={value || undefined}
    className="border-line bg-canvas rounded-lg border"
  >
    <span className="backdrop block h-9 w-14 rounded-lg" />
  </span>
);
