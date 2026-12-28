import { Search } from 'lucide-react';
import type { ComponentProps } from 'react';

/** Every search box of the app. `label` is read aloud and stands in the empty box. */
export default function SearchField({
  label,
  onText,
  className = '',
  ...input
}: Omit<ComponentProps<'input'>, 'onChange'> & {
  label: string;
  onText: (text: string) => void;
}) {
  return (
    <div className={`relative ${className}`}>
      <Search
        size={18}
        aria-hidden="true"
        className="text-soft pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2"
      />
      <input
        type="search"
        className="field pl-10.5"
        placeholder={label}
        aria-label={label}
        maxLength={60}
        autoComplete="off"
        onChange={(event) => onText(event.target.value)}
        {...input}
      />
    </div>
  );
}
