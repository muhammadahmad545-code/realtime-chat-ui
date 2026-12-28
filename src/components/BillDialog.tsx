import { useId, useState, type FormEvent } from 'react';
import {
  currencies,
  money,
  rememberCurrency,
  sharesOf,
  toHundredths,
  usualCurrency,
} from '../lib/money';
import type { NewBill, User } from '../lib/types';
import { useSafeClose } from '../lib/ui';
import Avatar from './Avatar';
import Dialog from './Dialog';

const MAX_PEOPLE = 50;
/** In a bigger group most people were not there. */
const ALL_UP_TO = 8;

/** Divides something you paid. */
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
  const [error, setError] = useState('');
  const close = useSafeClose(!!what || !!text, onClose);

  const listed = people.toSorted(
    (a, b) => Number(b.username === me) - Number(a.username === me),
  );
  const chosen = listed.filter(({ username }) => shared.has(username));
  const amount = toHundredths(text);
  const [each] = amount && chosen.length ? sharesOf(amount, chosen.length) : [];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!what.trim()) return setError('Write what it was for.');
    if (!amount) return setError('Write how much it was, such as 1250.50.');
    if (!chosen.some(({ username }) => username !== me)) {
      return setError('Choose who shares it with you.');
    }
    if (chosen.length > MAX_PEOPLE) {
      return setError(`Up to ${MAX_PEOPLE} people can share a bill.`);
    }
    if (amount < chosen.length) return setError('This is too little to share.');
    rememberCurrency(currency);
    onCreate(what.trim(), {
      amount,
      currency,
      people: chosen.map(({ username }) => username),
    });
    onClose();
  };

  return (
    <Dialog title="Split a bill" onClose={() => void close()}>
      <form onSubmit={submit} noValidate className="space-y-5">
        <div>
          <label className="label" htmlFor={`${id}-what`}>
            What did you pay for?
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
              How much in all?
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
        <fieldset>
          <legend className="label">Who shares it?</legend>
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
          {each ? (
            <>
              Each pays{' '}
              <strong className="text-ink tabular-nums">
                {money(each, currency)}
              </strong>
              .{' '}
            </>
          ) : (
            ''
          )}
          The app only keeps count. You give the money back to each other
          yourselves.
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
