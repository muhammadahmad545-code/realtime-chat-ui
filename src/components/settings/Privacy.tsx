import { useChat } from '../../lib/chat';
import type { Privacy as Choices } from '../../lib/types';
import { useUi } from '../../lib/ui';
import { useLastChoice } from '../../lib/useLastChoice';
import { useLoad } from '../../lib/useLoad';
import Problem from '../Problem';
import { LoadingRows } from '../States';
import { SwitchRow } from './Parts';

const CHOICES: [keyof Choices, string, string][] = [
  [
    'showOnline',
    'Show when you are online',
    'People you chat with can see when you are online or typing, and when you were last online.',
  ],
  [
    'showReading',
    'Show what you have read',
    'People can see when you have read their messages and seen their status.',
  ],
];

/** What other people get to know about you. */
export default function Privacy() {
  const { data, error, reload, setData } =
    useLoad<Choices>('/users/me/privacy');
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
            onDone={setData}
          />
        ))}
      </div>
      <p className="text-soft mt-5">
        If you turn one of these off, you also cannot see it for other people.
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
  onDone: (now: Choices) => void;
}) {
  const { call } = useChat();
  const { attempt } = useUi();
  const [chosen, choose] = useLastChoice(on, (next) =>
    attempt(async () =>
      onDone(
        await call<Choices>('/users/me/privacy', {
          method: 'PATCH',
          body: { [name]: next },
        }),
      ),
    ),
  );
  return (
    <div className="py-5 first:pt-0">
      <SwitchRow title={title} text={text} on={chosen} onChange={choose} />
    </div>
  );
}
