import { useCallback, useState } from 'react';
import { useChat } from '../lib/chat';
import StatusViewer from './StatusViewer';

/** Opens the statuses of someone, from anywhere in the app. */
export function useStatusViewer() {
  const { statuses } = useChat();
  const [start, setStart] = useState('');
  const close = useCallback(() => setStart(''), []);
  return {
    has: (username: string) =>
      statuses.some(({ user }) => user.username === username),
    show: setStart,
    viewer: start ? (
      <StatusViewer key={start} start={start} onClose={close} />
    ) : null,
  };
}
