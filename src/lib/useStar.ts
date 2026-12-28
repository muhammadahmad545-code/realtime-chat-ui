import { useChat } from './chat';
import { useUi } from './ui';

/** Puts a message on your own list of starred ones, or takes it off again. */
export function useStar() {
  const { call } = useChat();
  const { attempt } = useUi();
  const star = (message: { _id: string }, on: boolean): Promise<boolean> =>
    attempt(
      () => call(`/saved/${message._id}`, { method: on ? 'PUT' : 'DELETE' }),
      on
        ? 'Starred. You can find it under Starred messages.'
        : 'The star is removed',
      // Pressed by accident, the message would be hard to find again.
      on ? undefined : () => star(message, true),
    );
  return star;
}
