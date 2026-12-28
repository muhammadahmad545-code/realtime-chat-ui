import { useId, useState, type FormEvent } from 'react';
import {
  currencies,
  money,
  rememberCurrency,
  sharesOf,
  toHundredths,
  usualCurrency,
} from '../lib/money';
import { listNames } from '../lib/messages';
import type { NewBill, User } from '../lib/types';
import { useSafeClose } from '../lib/ui';
import Avatar from './Avatar';
import Dialog from './Dialog';

const MAX_PEOPLE = 50;
/** In a bigger group most people were not there. */
const ALL_UP_TO = 8;

/** Divides a cost between people. */
export default function BillDialog({
  people,
  me,
  onClose,
  onCreate,
}: {
  /** Everyone in the chat. */
  people: User[];
  me: string;
  onClose: () => void;
  onCreate: (what: string, bill: NewBill) => void;
}) {
  const id = useId();
  const [what, setWhat] = useState('');
  const [text, setText] = useState('');
  const [currency, setCurrency] = useState(usualCurrency);
  const [choices] = useState(currencies);
  const [shared, setShared] = useState(
    () =>
      new Set(
        people
          .map(({ username }) => username)
          .filter((name) => people.length <= ALL_UP_TO || name === me),
      ),
  );
  /** A username, or empty when nobody has. */
  const [paidBy, setPaidBy] = useState(me);
  const [error, setError] = useState('');
  const close = useSafeClose(!!what || !!text, onClose);

  const listed = people.toSorted(
    (a, b) => Number(b.username === me) - Number(a.username === me),
  );
  const chosen = listed.filter(({ username }) => shared.has(username));
  const amount = toHundredths(text);
  const payer = people.find(({ username }) => username === paidBy);
  const others = chosen.filter(({ username }) => username !== paidBy);
  // Whoever paid gives nobody anything, so their part does not count.
  const parts = (amount ? sharesOf(amount, chosen.length) : []).filter(
    (_, n) => chosen[n]!.username !== paidBy,
  );
  const least = parts.at(-1);
  const part = !!least && (
    <>
      {parts[0] !== least && 'about '}
      <strong className="text-ink">{money(least, currency)}</strong>
    </>
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!what.trim()) return setError('Write what the bill is for.');
    if (!amount) return setError('Write the total amount, such as 1250.50.');
    if (paidBy ? !others.length : chosen.length < 2) {
      return setError('Choose who else shares the cost.');
    }
    if (chosen.length > MAX_PEOPLE) {
      return setError(`Up to ${MAX_PEOPLE} people can share a bill.`);
    }
    if (amount < chosen.length)
      return setError('The amount is too small to divide.');
    rememberCurrency(currency);
    onCreate(what.trim(), {
      amount,
      currency,
      paidBy,
      people: chosen.map(({ username }) => username),
    });
    onClose();
  };

  return (
    <Dialog title="Split a bill" onClose={() => void close()}>
      <form
        onSubmit={submit}
        onChange={() => setError('')}
        noValidate
        className="space-y-5"
      >
        <div>
          <label className="label" htmlFor={`${id}-what`}>
            What is the bill for?
          </label>
          <input
            id={`${id}-what`}
            className="field"
            dir="auto"
            value={what}
            onChange={(event) => setWhat(event.target.value)}
            placeholder="Dinner on Friday"
            maxLength={120}
            autoComplete="off"
            autoFocus
          />
        </div>
        <div className="flex gap-2">
          <div className="min-w-0 flex-1">
            <label className="label" htmlFor={`${id}-amount`}>
              Total amount
            </label>
            <input
              id={`${id}-amount`}
              className="field tabular-nums"
              inputMode="decimal"
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={20}
              autoComplete="off"
            />
          </div>
          <div className="w-28 shrink-0">
            <label className="label" htmlFor={`${id}-currency`}>
              Currency
            </label>
            <select
              id={`${id}-currency`}
              className="field"
              value={currency}
              onChange={(event) => setCurrency(event.target.value)}
            >
              {choices.map((code) => (
                <option key={code}>{code}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="label" htmlFor={`${id}-payer`}>
            Who paid the bill?
          </label>
          <select
            id={`${id}-payer`}
            className="field"
            value={paidBy}
            onChange={(event) => setPaidBy(event.target.value)}
          >
            {listed.map(({ username, name }) => (
              <option key={username} value={username}>
                {username === me ? 'I paid' : `${name} paid`}
              </option>
            ))}
            <option value="">Nobody has paid yet</option>
          </select>
        </div>
        <fieldset>
          <legend className="label">Who shares the cost?</legend>
          <ul className="max-h-60 overflow-y-auto">
            {listed.map((user) => (
              <li key={user.username}>
                <label className="hover:bg-field -mx-2 flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-2">
                  <Avatar user={user} size={32} />
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {user.username === me ? 'You' : user.name}
                  </span>
                  <input
                    type="checkbox"
                    className="accent-brand size-5"
                    checked={shared.has(user.username)}
                    onChange={({ target }) =>
                      setShared((old) => {
                        const next = new Set(old);
                        if (target.checked) next.add(user.username);
                        else next.delete(user.username);
                        return next;
                      })
                    }
                  />
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
        <p role="status" className="text-soft text-sm">
          {part &&
            others.length > 0 &&
            (!payer ? (
              <>Each person has to pay {part}. </>
            ) : (
              <>
                {listNames(
                  others.map(({ username, name }) =>
                    username === me ? 'You' : name,
                  ),
                )}{' '}
                {others.length > 1 || others[0]!.username === me
                  ? 'have'
                  : 'has'}{' '}
                to give {payer.username === me ? 'you' : payer.name} {part}
                {others.length > 1 && ' each'}.{' '}
              </>
            ))}
          The app does not send money. It only shows who has paid.
        </p>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <button className="button w-full">Send bill</button>
      </form>
    </Dialog>
  );
}
