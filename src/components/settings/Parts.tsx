import { useId, type CSSProperties, type ReactNode } from 'react';
import { useChoice, type Choice, type Chosen } from '../../lib/choices';
import SwitchInput from '../SwitchInput';

/** What belongs together on a page of the settings. */
export function Section({
  title,
  text,
  children,
}: {
  title: string;
  text?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="border-line space-y-6 border-t pt-6 not-first:mt-8 first:border-0 first:pt-0"
    >
      <div>
        <h2 id={id} className="text-xl font-bold">
          {title}
        </h2>
        {text && <p className="text-soft mt-1">{text}</p>}
      </div>
      {children}
    </section>
  );
}

/** Something that is on or off, with a word about it. */
export function SwitchRow({
  title,
  text,
  on,
  onChange,
}: {
  title: string;
  text?: ReactNode;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <div>
      <label className="relative flex cursor-pointer items-center gap-3">
        <SwitchInput on={on} onChange={onChange} />
        <span className="font-semibold">{title}</span>
      </label>
      {text && <p className="text-soft mt-2 text-sm">{text}</p>}
    </div>
  );
}

type Named<T> = {
  [Name in Choice]: Chosen<Name> extends T ? Name : never;
}[Choice];

/** One of the choices that are kept on this device. */
export function ChoiceSwitch({
  name,
  ...row
}: {
  name: Named<boolean>;
  title: string;
  text?: ReactNode;
}) {
  const [on, setOn] = useChoice(name);
  return <SwitchRow {...row} on={on} onChange={setOn} />;
}

export function ChoiceSlider({
  name,
  title,
  least,
  most,
  className = '',
  say = (value) => `${value}%`,
  onDone,
}: {
  name: Named<number>;
  title: string;
  least: number;
  most: number;
  className?: string;
  /** What the number means. */
  say?: (value: number) => string;
  /** The slider was let go. */
  onDone?: () => void;
}) {
  const [value, setValue] = useChoice(name);
  const at = ((value - least) / (most - least)) * 100;
  return (
    <label className="block">
      <span className="label flex justify-between gap-3">
        {title}
        <span className="text-soft font-normal tabular-nums">{say(value)}</span>
      </span>
      <input
        type="range"
        className={`slider text-brand w-full ${className}`}
        style={{ '--at': `${at}%` } as CSSProperties}
        min={least}
        max={most}
        value={value}
        aria-valuetext={say(value)}
        onChange={({ target }) => setValue(Number(target.value))}
        onPointerUp={onDone}
        onKeyUp={({ key }) => {
          // Not for Tab, which only leads here.
          if (/^(Arrow|Page|Home|End)/.test(key)) onDone?.();
        }}
      />
    </label>
  );
}
