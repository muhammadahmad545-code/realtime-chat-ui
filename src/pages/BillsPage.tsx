import { ReceiptText } from 'lucide-react';
import { Link } from 'react-router-dom';
import Problem from '../components/Problem';
import Shell, { Page } from '../components/Shell';
import { Empty, LoadingRows } from '../components/States';
import { useChat } from '../lib/chat';
import { listNames, plainText, titleOf } from '../lib/messages';
import { money } from '../lib/money';
import type { MessageInChat } from '../lib/types';
import { useUi } from '../lib/ui';
import { useFromChats } from '../lib/useFromChats';

/** One sum for each currency: "PKR 500.00 and $3.00". */
function total(parts: { amount: number; currency: string }[]): string {
  const sums = new Map<string, number>();
  for (const { amount, currency } of parts) {
    sums.set(currency, (sums.get(currency) ?? 0) + amount);
  }
  return [...sums].map(([code, sum]) => money(sum, code)).join(' and ');
}

/** Everything that is not paid back yet, in all your chats. */
export default function BillsPage() {
  const { me, call } = useChat();
  const { attempt } = useUi();
  const { data, error, reload } = useFromChats('/bills', 'bill');
  const open = (data ?? []).map(({ message, room }) => {
    const mine = message.sender === me.username;
    const { shares, currency } = message.bill!;
    const unpaid = shares.filter(
      ({ paid, user }) => !paid && (mine || user.username === me.username),
    );
    const amount = unpaid.reduce((sum, share) => sum + share.amount, 0);
    const names = unpaid.map(({ user }) => user.name);
    return { message, room, mine, currency, amount, names };
  });
  const pay = ({ message }: MessageInChat) =>
    attempt(async () => {
      await call(`/bills/${message._id}/paid`, {
        method: 'PUT',
        body: { username: me.username, paid: true },
      });
      reload();
    }, `${message.name} sees that you paid`);
  const part = (title: string, mine: boolean) => {
    const bills = open.filter((bill) => bill.mine === mine);
    if (!bills.length) return null;
    return (
      <section aria-label={title} className="mb-8">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
          <h2 className="text-xl font-bold">{title}</h2>
          <p className="font-display text-xl font-bold tabular-nums">
            {total(bills)}
          </p>
        </div>
        <ul className="card-list">
          {bills.map(({ message, room, amount, currency, names }) => (
            <li
              key={message._id}
              className="relative flex flex-wrap items-center gap-x-4 gap-y-2"
            >
              <div className="min-w-0 flex-1">
                <Link
                  dir="auto"
                  className="block font-semibold wrap-anywhere after:absolute after:inset-0"
                  to={`/chat/${room.name}`}
                  state={{ came: true, jump: message._id }}
                >
                  {plainText(message.content)}
                </Link>
                <p className="text-soft text-sm wrap-anywhere">
                  {mine ? `From ${listNames(names)}` : `To ${message.name}`}
                  {!room.person && `, in ${titleOf(room)}`}
                </p>
              </div>
              <span className="font-semibold tabular-nums">
                {money(amount, currency)}
              </span>
              {!mine && (
                <button
                  className="button-quiet relative z-10 px-3 text-sm"
                  aria-label={`I paid ${money(amount, currency)} for ${message.content}`}
                  onClick={() => void pay({ message, room })}
                >
                  I paid
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
    );
  };
  return (
    <Shell title="Bills">
      <Page title="Bills">
        {error && !data ? (
          <Problem text={error} onRetry={reload} />
        ) : !data ? (
          <LoadingRows />
        ) : !open.length ? (
          <Empty Icon={ReceiptText} title="Nobody owes anything">
            Did you pay for others? In a chat, press the plus next to the
            message box and choose “Split a bill”.
          </Empty>
        ) : (
          <>
            {part('You owe', false)}
            {part('You get back', true)}
          </>
        )}
      </Page>
    </Shell>
  );
}
