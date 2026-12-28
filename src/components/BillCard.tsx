import { Check } from 'lucide-react';
import { GONE } from '../lib/messages';
import { money } from '../lib/money';
import type { Bill, Message } from '../lib/types';
import { useLastChoice } from '../lib/useLastChoice';

/** A shared cost: who paid it, and who still has to pay their part. */
export default function BillCard({
  message,
  bill,
  me,
  onPaid,
}: {
  message: Message;
  bill: Bill;
  me: string;
  /** Which of the shares. */
  onPaid: (share: number, paid: boolean) => Promise<unknown>;
}) {
  const { amount, currency, payer, shares } = bill;
  const total = money(amount, currency);
  /** They deleted their account, so there is nobody to give money back to. */
  const nobody = payer?.username === GONE;
  const nameOf = (user: { username: string; name: string }) =>
    user.username === me ? 'You' : user.name;
  const open = shares.filter((share) => !share.paid);
  const left = money(
    open.reduce((sum, share) => sum + share.amount, 0),
    currency,
  );
  const own = nobody
    ? undefined
    : open.find((share) => share.user.username === me);
  /** They get the money, or made a bill that nobody has paid. */
  const mayTickAll = (payer?.username ?? message.sender) === me;
  return (
    <div className="w-80 max-w-full px-3.5 pb-3">
      <p
        className={`font-display leading-tight font-bold tabular-nums wrap-anywhere ${total.length > 12 ? 'text-xl' : 'text-3xl'}`}
      >
        {total}
      </p>
      <p className="mb-2 text-sm wrap-anywhere">
        {payer ? `${nameOf(payer)} paid the bill` : 'Nobody has paid yet'}
      </p>
      <ul aria-label={`Who shares ${message.content}`}>
        {shares.map((share, n) => {
          const { username } = share.user;
          const about = {
            name: nameOf(share.user),
            amount: money(share.amount, currency),
          };
          // Several accounts may be deleted, and then have the same name.
          return share.paid && username === payer?.username ? (
            <li key={n} className="flex min-h-11 items-center gap-2.5 py-1">
              <span className="grid size-5 shrink-0 place-items-center">
                <Check size={18} strokeWidth={3} aria-hidden="true" />
              </span>
              <Part {...about} text="Paid the bill" />
            </li>
          ) : (
            <Share
              key={n}
              {...about}
              paid={share.paid}
              disabled={nobody || (!mayTickAll && username !== me)}
              onPaid={(paid) => onPaid(n, paid)}
            />
          );
        })}
      </ul>
      <p className="mt-2 text-sm font-semibold wrap-anywhere">
        {!open.length
          ? 'Everyone has paid'
          : nobody
            ? 'Whoever paid the bill has deleted their account'
            : payer?.username === me
              ? `You will get ${left} back`
              : own
                ? `You have to ${payer ? `give ${payer.name}` : 'pay'} ${money(own.amount, currency)}`
                : payer
                  ? `${payer.name} will get ${left} back`
                  : `${left} is not paid yet`}
      </p>
      {(own || (mayTickAll && open.length > 0)) && (
        <p className="text-sm wrap-anywhere">
          {own
            ? 'Tick your name when you have paid.'
            : payer
              ? 'Tick a name when they have paid you.'
              : 'Tick a name when they have paid.'}
        </p>
      )}
    </div>
  );
}

function Part({
  name,
  amount,
  text,
}: {
  name: string;
  amount: string;
  text: string;
}) {
  return (
    <>
      <span className="min-w-0 flex-1">
        <span dir="auto" className="block truncate">
          {name}
        </span>
        <span className="block text-xs">{text}</span>
      </span>
      <span className="tabular-nums">{amount}</span>
    </>
  );
}

function Share({
  name,
  amount,
  paid,
  disabled,
  onPaid,
}: {
  name: string;
  amount: string;
  paid: boolean;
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
        className="flex min-h-11 w-full items-center gap-2.5 rounded-lg py-1 text-left enabled:hover:bg-current/8"
        disabled={disabled}
        onClick={() => choose(!on)}
      >
        <span
          aria-hidden="true"
          className={`grid size-5 shrink-0 place-items-center rounded-md border-2 border-current transition-colors ${on ? 'bg-current' : ''}`}
        >
          {on && <Check size={14} strokeWidth={4} className="list-check" />}
        </span>
        <Part name={name} amount={amount} text={on ? 'Paid' : 'Not paid yet'} />
      </button>
    </li>
  );
}
