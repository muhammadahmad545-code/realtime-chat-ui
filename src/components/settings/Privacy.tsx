import { useChat } from '../../lib/chat';
import type { Privacy as Choices } from '../../lib/types';
import { useUi } from '../../lib/ui';
import { useLastChoice } from '../../lib/useLastChoice';
import { useLoad } from '../../lib/useLoad';
import Problem from '../Problem';
import { LoadingRows } from '../States';
import SwitchInput from '../SwitchInput';

const CHOICES: [keyof Choices, string, string][] = [
  [
    'showOnline',
    'Show when you are online',
    'People you chat with see that you are here or typing, and when you were here last.',
  ],
  [
    'showReading',
    'Show what you have read',
    'People see “Seen” on their messages, and that you looked at their status.',
  ],
];

/** What other people get to know about you. */
export default function Privacy() {
  const { data, error, reload } = useLoad<Choices>('/users/me/privacy');
  if (!data) {
    return error ? (
      <Problem text={error} onRetry={reload} />
    ) : (
      <LoadingRows rows={2} />
    );
  }
  return (
    <>
      <div className="divide-line divide-y">
        {CHOICES.map(([name, title, text]) => (
          <Choice
            key={name}
            name={name}
            title={title}
            text={text}
            on={data[name]}
            onDone={reload}
          />
        ))}
      </div>
      <p className="text-soft mt-5">
        It is fair both ways: what you do not show, you do not see of others
        either.
      </p>
    </>
  );
}

function Choice({
  name,
  title,
  text,
  on,
  onDone,
}: {
  name: keyof Choices;
  title: string;
  text: string;
  on: boolean;
  onDone: () => void;
}) {
  const { call } = useChat();
  const { attempt } = useUi();
  const [chosen, choose] = useLastChoice(on, async (next) => {
    await attempt(() =>
      call('/users/me/privacy', { method: 'PATCH', body: { [name]: next } }),
    );
    onDone();
  });
  return (
    <div className="py-5 first:pt-0">
      <label className="relative flex cursor-pointer items-center gap-3">
        <SwitchInput on={chosen} onChange={choose} />
        <span className="font-semibold">{title}</span>
      </label>
      <p className="text-soft mt-2 text-sm">{text}</p>
    </div>
  );
}
