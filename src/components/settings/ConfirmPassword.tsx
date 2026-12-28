import { useState, type FormEvent } from 'react';
import { useSubmit } from '../../lib/useSubmit';
import Dialog from '../Dialog';
import FormError from '../FormError';
import PasswordField from '../PasswordField';

/** Asks for the password before something that could lock you out. */
export default function ConfirmPassword({
  title,
  text,
  action,
  danger,
  onConfirm,
  onClose,
}: {
  title: string;
  text: string;
  action: string;
  danger?: boolean;
  onConfirm: (password: string) => Promise<void>;
  onClose: () => void;
}) {
  const [password, setPassword] = useState('');
  const { error, setError, busy, send } = useSubmit();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!password) {
      setError('Enter your password.');
      return;
    }
    await send(() => onConfirm(password));
  };
  return (
    <Dialog title={title} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-5">
        <p className="text-soft">{text}</p>
        <PasswordField
          label="Your password"
          value={password}
          onChange={setPassword}
        />
        <FormError text={error} />
        <button
          className={`button w-full ${danger ? 'button-danger' : ''}`}
          disabled={busy}
        >
          {action}
        </button>
      </form>
    </Dialog>
  );
}
