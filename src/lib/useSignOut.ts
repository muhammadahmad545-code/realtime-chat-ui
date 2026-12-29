import { useCallback } from 'react';
import { useCalls } from './calls';
import { useChat } from './chat';
import { hasUnsaved } from './kept';
import { useSession } from './session';
import { useUi } from './ui';

/** Signs out, but asks first: without the password, there is no way back in. */
export function useSignOut() {
  const { outbox } = useChat();
  const { engine } = useCalls();
  const { signOut } = useSession();
  const { confirm } = useUi();
  const waiting = outbox.filter((item) => !item.sent).length;
  return useCallback(async () => {
    const lost = waiting
      ? `${waiting === 1 ? 'One message has' : `${waiting} messages have`} not been sent yet and would be lost.`
      : hasUnsaved() && 'What you wrote and did not send yet would be lost.';
    const yes = await confirm({
      title: 'Sign out now?',
      text: lost || 'You need your username and password to sign in again.',
      action: 'Sign out',
      danger: !!lost,
    });
    if (!yes) return;
    engine.hangUp();
    signOut();
  }, [waiting, confirm, engine, signOut]);
}
