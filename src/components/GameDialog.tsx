import { GAMES } from '../lib/games';
import type { GameKind, Side } from '../lib/types';
import Dialog from './Dialog';
import { Board } from './GameCard';

const sample = (fields: string) =>
  [...fields].map((sign) => (sign === '.' ? null : (Number(sign) as Side)));
/** A game in the middle, to show what each of them is. */
const SAMPLES: Record<GameKind, (Side | null)[]> = {
  three: sample('0.1.1.0.0'),
  four: sample(`${'.'.repeat(21)}...1.....100...01010.`),
};

/** Asks the others to play. */
export default function GameDialog({
  title,
  direct,
  onClose,
  onStart,
}: {
  title: string;
  direct: boolean;
  onClose: () => void;
  onStart: (kind: GameKind) => void;
}) {
  return (
    <Dialog title="Play a game" onClose={onClose}>
      <p className="text-soft mb-5">
        {direct
          ? `${title} makes the first move.`
          : `Whoever in ${title} makes the first move plays against you.`}
      </p>
      <div className="grid grid-cols-2 gap-3">
        {(Object.keys(GAMES) as GameKind[]).map((kind) => (
          <button
            key={kind}
            className="border-line hover:border-brand flex flex-col rounded-2xl border-2 p-3 text-left transition-colors"
            onClick={() => {
              onStart(kind);
              onClose();
            }}
          >
            <span aria-hidden="true" className="mb-3 block w-full">
              <Board kind={kind} board={SAMPLES[kind]} />
            </span>
            <span className="mt-auto font-semibold">{GAMES[kind].name}</span>
            <span className="text-soft text-sm">{GAMES[kind].rules}</span>
          </button>
        ))}
      </div>
    </Dialog>
  );
}
