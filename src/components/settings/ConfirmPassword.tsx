import { useState, type FormEvent } from 'react';
import Dialog from '../Dialog';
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
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!password) {
      setError('Enter your password.');
      return;
    }
    setBusy(true);
    try {
      await onConfirm(password);
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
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
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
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
