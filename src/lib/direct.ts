import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useChat } from './chat';
import type { User } from './types';
import { useUi } from './ui';

/** Opens the conversation with someone. */
export function useOpenDirect() {
  const { call } = useChat();
  const { attempt } = useUi();
  const navigate = useNavigate();
  return useCallback(
    (username: string) =>
      attempt(async () => {
        const { name } = await call<{ name: string }>('/direct', {
          method: 'POST',
          body: { username },
        });
        navigate(`/chat/${name}`, { state: { came: true } });
      }),
    [call, attempt, navigate],
  );
}

/** Asks first, because it also ends a conversation. */
export function useBlock() {
  const { call } = useChat();
  const { attempt, confirm } = useUi();
  return useCallback(
    async (
      { username, name }: Pick<User, 'username' | 'name'>,
      on: boolean,
    ) => {
      const path = `/users/me/blocked/${encodeURIComponent(username)}`;
      if (!on) {
        return attempt(
          () => call(path, { method: 'DELETE' }),
          `${name} can write to you again`,
        );
      }
      const yes = await confirm({
        title: `Block ${name}?`,
        text: 'You cannot send each other direct messages, and they cannot invite you to groups. In groups you are both in, you still see each other’s messages. They are not told.',
        action: 'Block',
        danger: true,
      });
      return (
        yes &&
        attempt(() => call(path, { method: 'PUT' }), `${name} is blocked`)
      );
    },
    [call, attempt, confirm],
  );
}
