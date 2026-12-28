import { useId, type ComponentProps } from 'react';

/** One line to type in, with its name above it. What comes inside is shown below. */
export default function TextField({
  label,
  optional,
  className = '',
  hidden,
  onChange,
  children,
  id: given,
  ...rest
}: Omit<ComponentProps<'input'>, 'onChange'> & {
  label: string;
  optional?: boolean;
  onChange: (text: string) => void;
}) {
  const own = useId();
  const id = given ?? own;
  return (
    <div hidden={hidden}>
      <label className="label" htmlFor={id}>
        {label}
        {optional && <span className="text-soft font-normal"> Optional</span>}
      </label>
      <input
        dir="auto"
        autoComplete="off"
        {...rest}
        id={id}
        className={`field ${className}`}
        onChange={(event) => onChange(event.target.value)}
      />
      {children}
    </div>
  );
}
