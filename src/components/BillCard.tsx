import { Check } from 'lucide-react';
import { money } from '../lib/money';
import type { Bill, Message } from '../lib/types';
import { useLastChoice } from '../lib/useLastChoice';

/** What someone paid for several people, and who has given their part back. */
export default function BillCard({
  message,
  bill,
  me,
  onPaid,
}: {
  message: Message;
  bill: Bill;
  me: string;
  onPaid: (username: string, paid: boolean) => Promise<unknown>;
}) {
  const { amount, currency, shares } = bill;
  const mine = message.sender === me;
  const open = shares.filter((share) => !share.paid);
  const owed = open.reduce((sum, share) => sum + share.amount, 0);
  const own = open.find((share) => share.user.username === me);
  return (
    <div className="w-80 max-w-full px-3.5 pb-3">
      <p className="font-display text-3xl leading-tight font-bold tabular-nums wrap-anywhere">
        {money(amount, currency)}
      </p>
      <p className="mb-2 text-sm">{mine ? 'You' : message.name} paid</p>
      <ul aria-label={`Who shares ${message.content}`}>
        {shares.map((share, n) => {
          const { username } = share.user;
          return (
            <Share
              // Several accounts may be deleted, and then have the same name.
              key={n}
              name={username === me ? 'You' : share.user.name}
              amount={money(share.amount, currency)}
              paid={share.paid}
              payer={username === message.sender}
              disabled={!mine && username !== me}
              onPaid={(paid) => onPaid(username, paid)}
            />
          );
        })}
      </ul>
      <p className="mt-2 text-sm font-semibold wrap-anywhere">
        {!open.length
          ? 'Everyone has paid their part'
          : mine
            ? `You get back ${money(owed, currency)}`
            : own
              ? `You owe ${message.name} ${money(own.amount, currency)}`
              : `${money(owed, currency)} still to be paid back`}
      </p>
    </div>
  );
}

function Share({
  name,
  amount,
  paid,
  payer,
  disabled,
  onPaid,
}: {
  name: string;
  amount: string;
  paid: boolean;
  /** Paid the whole bill, so there is nothing to tick. */
  payer: boolean;
  disabled: boolean;
  onPaid: (paid: boolean) => Promise<unknown>;
}) {
  const [on, choose] = useLastChoice(paid, onPaid);
  return (
    <li>
      <button
        role="checkbox"
        aria-checked={on}
        aria-label={`${name} paid ${amount}`}
        className="flex min-h-9 w-full items-center gap-2.5 rounded-lg py-1.5 text-left enabled:hover:bg-current/8 pointer-coarse:min-h-11"
        disabled={disabled || payer}
        onClick={() => choose(!on)}
      >
        <span
          aria-hidden="true"
          className={`grid size-5 shrink-0 place-items-center rounded-md border-2 border-current transition-colors ${on ? 'bg-current' : ''}`}
        >
          {on && <Check size={14} strokeWidth={4} className="list-check" />}
        </span>
        <span dir="auto" className="min-w-0 flex-1 truncate">
          {name}
        </span>
        <span className={`tabular-nums ${on ? 'line-through opacity-75' : ''}`}>
          {amount}
        </span>
      </button>
    </li>
  );
}
