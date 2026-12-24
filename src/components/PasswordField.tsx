import { useId, useState } from 'react';

const WORDS = ['', 'Easy to guess', 'Fair', 'Good', 'Strong'];

/** A rough guide only; the server decides what is refused. */
function strength(password: string): number {
  if (!password) return 0;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z\d]/].filter((kind) =>
    kind.test(password),
  ).length;
  const variety = new Set(password).size;
  if (password.length < 8 || variety < 5) return 1;
  // Length counts for more than odd characters.
  const points = password.length + variety / 2 + kinds * 2;
  return points > 28 ? 4 : points > 21 ? 3 : 2;
}

export default function PasswordField({
  label = 'Password',
  value,
  onChange,
  isNew,
}: {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  /** For choosing a password: shows how strong it is. */
  isNew?: boolean;
}) {
  const id = useId();
  const [show, setShow] = useState(false);
  const level = strength(value);
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          className="field pr-18"
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={isNew ? 'new-password' : 'current-password'}
          maxLength={72}
          aria-describedby={isNew ? `${id}-help` : undefined}
        />
        <button
          type="button"
          className="text-soft absolute inset-y-0 right-0 px-4 text-sm font-semibold"
          onClick={() => setShow(!show)}
          aria-label={show ? 'Hide password' : 'Show password'}
        >
          {show ? 'Hide' : 'Show'}
        </button>
      </div>
      {isNew && (
        <div id={`${id}-help`} className="mt-2">
          <div className="flex gap-1" aria-hidden="true">
            {[1, 2, 3, 4].map((step) => (
              <span
                key={step}
                className={`h-1 flex-1 rounded-full transition-colors ${
                  step > level
                    ? 'bg-line'
                    : level === 1
                      ? 'bg-danger'
                      : 'bg-brand'
                }`}
              />
            ))}
          </div>
          <p className="text-soft mt-1.5 text-sm">
            {value.length < 8
              ? 'At least 8 characters. A few random words work well.'
              : WORDS[level]}
          </p>
        </div>
      )}
    </div>
  );
}
