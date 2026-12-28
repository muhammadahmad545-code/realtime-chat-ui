import { Check } from 'lucide-react';

/** The box in front of something in a message that can be ticked. */
export default function TickBox({
  on,
  className = '',
}: {
  on: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`grid size-5 shrink-0 place-items-center rounded-md border-2 border-current transition-colors ${on ? 'bg-current' : ''} ${className}`}
    >
      {on && <Check size={14} strokeWidth={4} className="list-check" />}
    </span>
  );
}
