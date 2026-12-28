import { useCallback } from 'react';
import { useCalls } from './calls';
import { useChat } from './chat';
import { useSession } from './session';
import { useUi } from './ui';

/** Signs out, but asks first when a message would be lost. */
export function useSignOut() {
  const { outbox } = useChat();
  const { engine } = useCalls();
  const { signOut } = useSession();
  const { confirm } = useUi();
  const waiting = outbox.filter((item) => !item.sent).length;
  return useCallback(async () => {
    const yes =
      !waiting ||
      (await confirm({
        title: 'Sign out now?',
        text: `${waiting === 1 ? 'One message has' : `${waiting} messages have`} not been sent yet and would be lost.`,
        action: 'Sign out',
        danger: true,
      }));
    if (!yes) return;
    engine.hangUp();
    signOut();
  }, [waiting, confirm, engine, signOut]);
}
