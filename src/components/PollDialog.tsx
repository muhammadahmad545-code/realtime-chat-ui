import { useId, useState, type FormEvent } from 'react';
import type { NewPoll } from '../lib/types';
import { useSafeClose } from '../lib/ui';
import Dialog from './Dialog';

const MAX_ANSWERS = 10;

/** Writes a question with answers to choose from. */
export default function PollDialog({
  title,
  direct,
  onClose,
  onCreate,
}: {
  /** Where it is sent to: a room, or the other person. */
  title: string;
  direct: boolean;
  onClose: () => void;
  onCreate: (question: string, poll: NewPoll) => void;
}) {
  const id = useId();
  const [question, setQuestion] = useState('');
  const [answers, setAnswers] = useState(['', '']);
  const [multiple, setMultiple] = useState(false);
  const [error, setError] = useState('');
  const close = useSafeClose(
    !!question || answers.some((text) => text),
    onClose,
  );

  const change = (at: number, text: string) =>
    setAnswers((old) => {
      const next = old.with(at, text);
      // There is always an empty one to go on with.
      return next.at(-1)!.trim() && next.length < MAX_ANSWERS
        ? [...next, '']
        : next;
    });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const options = answers.map((text) => text.trim()).filter(Boolean);
    const different = new Set(options.map((text) => text.toLowerCase()));
    if (!question.trim()) return setError('Write a question.');
    if (options.length < 2) return setError('Write at least two answers.');
    if (different.size < options.length) {
      return setError('Two answers are the same.');
    }
    onCreate(question.trim(), { options, multiple });
    onClose();
  };

  return (
    <Dialog title="New poll" onClose={() => void close()}>
      <form onSubmit={submit} className="space-y-5">
        <div>
          <label className="label" htmlFor={`${id}-question`}>
            Question
          </label>
          <input
            id={`${id}-question`}
            className="field"
            dir="auto"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            maxLength={300}
            autoComplete="off"
            autoFocus
          />
        </div>
        <fieldset>
          <legend className="label">Answers</legend>
          <div className="space-y-2">
            {answers.map((text, i) => (
              <input
                key={i}
                className="field"
                dir="auto"
                value={text}
                onChange={(event) => change(i, event.target.value)}
                placeholder={i < 2 ? `Answer ${i + 1}` : 'Another answer'}
                aria-label={`Answer ${i + 1}`}
                maxLength={80}
                autoComplete="off"
              />
            ))}
          </div>
        </fieldset>
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            className="accent-brand size-5 shrink-0"
            checked={multiple}
            onChange={(event) => setMultiple(event.target.checked)}
          />
          <span className="font-semibold">Allow more than one answer</span>
        </label>
        <p className="text-soft text-sm">
          {direct
            ? `You and ${title} can both see who voted for what.`
            : `Everyone in ${title} can see who voted for what.`}
        </p>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <button className="button w-full">Send poll</button>
      </form>
    </Dialog>
  );
}
