import type { ChangeList } from '../components/ChecklistCard';
import { useChat } from './chat';
import type { Answer, GameKind, Message } from './types';
import { useUi } from './ui';
import { useStar } from './useStar';

/** What can be done with a message by asking the server. */
export function useMessageActions(
  name: string,
  /** Shows the version of a message that the server answers with. */
  update: (message: Message) => void,
  onSent: () => void,
) {
  const { call, send } = useChat();
  const { attempt, confirm } = useUi();
  const star = useStar();
  /** The server answers with the new version of the message. */
  const change = (path: string, method: string, body?: object) =>
    attempt(async () => update(await call<Message>(path, { method, body })));

  return {
    react: (message: Message, emoji: string, on: boolean) =>
      attempt(() =>
        call(`/chat/messages/${message._id}/reactions`, {
          method: 'POST',
          body: { emoji, on },
        }),
      ),
    pin: (message: Message, pinned: boolean) =>
      attempt(
        () =>
          call(`/chat/messages/${message._id}/pin`, {
            method: 'PUT',
            body: { pinned },
          }),
        pinned ? 'Pinned' : 'Unpinned',
      ),
    save: star,
    vote: ({ _id }: Message, options: number[]) =>
      change(`/chat/messages/${_id}/vote`, 'PUT', { options }),
    closePoll: async (message: Message) => {
      const yes = await confirm({
        title: 'End this poll?',
        text: 'The result stays, but nobody can vote any more. This cannot be undone.',
        action: 'End poll',
      });
      if (!yes) return;
      await attempt(() =>
        call(`/chat/messages/${message._id}/close`, { method: 'POST' }),
      );
    },
    answer: ({ _id }: Message, answer: Answer | null) =>
      change(`/events/${_id}/answer`, 'PUT', answer ? { answer } : {}),
    list: ({ _id }: Message, ...[method, item, body]: Parameters<ChangeList>) =>
      change(`/lists/${_id}/items${item ? `/${item}` : ''}`, method, body),
    move: ({ _id, game }: Message, place: number) =>
      change(`/games/${_id}/moves`, 'POST', { place, turn: game!.moves }),
    giveUp: async ({ _id, game }: Message) => {
      const yes =
        !game?.players[1] ||
        (await confirm({
          title: 'Give up?',
          text: 'The other player wins this game.',
          action: 'Give up',
          cancel: 'Keep playing',
        }));
      if (yes) await change(`/games/${_id}/give-up`, 'POST');
    },
    play: (game: GameKind) => {
      send({ room: name, content: '', game });
      onSent();
    },
    paid: ({ _id }: Message, share: number, paid: boolean) =>
      change(`/bills/${_id}/paid`, 'PUT', { share, paid }),
    cancelEvent: async (message: Message) => {
      const yes = await confirm({
        title: 'Cancel this event?',
        text: 'Everyone who wanted to come is told. This cannot be undone.',
        action: 'Cancel event',
        cancel: 'Keep it',
        danger: true,
      });
      if (!yes) return;
      await attempt(() =>
        call(`/events/${message._id}/cancel`, { method: 'POST' }),
      );
    },
    /** For you, or for everyone. */
    drop: ({ _id }: Message, forAll: boolean) =>
      attempt(
        () =>
          forAll
            ? call(`/chat/messages/${_id}`, { method: 'DELETE' })
            : call(`/chat/messages/${_id}/hide`, { method: 'POST' }),
        forAll ? undefined : 'Deleted for you',
      ),
  };
}
