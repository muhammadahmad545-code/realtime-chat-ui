import { SendHorizontal } from 'lucide-react';
import type { ComponentProps } from 'react';

/** The round button at the end of the message box. */
export default function SendButton(props: ComponentProps<'button'>) {
  return (
    <button
      {...props}
      className="button m-1.5 grid size-9 min-h-0 shrink-0 place-items-center p-0 disabled:opacity-35"
    >
      <SendHorizontal size={19} />
    </button>
  );
}
