import { Circle, X } from 'lucide-react';
import { useState } from 'react';
import { COLUMNS, gameState, GAMES, landing, mayMove } from '../lib/games';
import type { Game, GameKind, Side } from '../lib/types';

/** A sign as well as a colour, for people who do not see the difference. */
export function Piece({ side, small }: { side: Side; small?: boolean }) {
  const Icon = side ? Circle : X;
  return (
    <span
      aria-hidden="true"
      className={`grid place-items-center rounded-full ${small ? 'size-5 ring-1 ring-current/50' : 'size-[84%]'} ${side ? 'bg-accent text-on-accent' : 'bg-brand text-on-brand'}`}
    >
      <Icon className="size-[56%]" strokeWidth={3.5} />
    </span>
  );
}

/** The board alone, also to show what a game looks like. */
export function Board({
  kind,
  board,
  line = [],
  children,
}: Pick<Game, 'kind' | 'board'> & {
  line?: number[];
  /** What can be pressed lies on top. */
  children?: React.ReactNode;
}) {
  return (
    <span className="bg-raised text-ink shadow-card relative block rounded-xl p-1.5">
      <span
        className="grid gap-1"
        style={{ gridTemplateColumns: `repeat(${COLUMNS[kind]}, 1fr)` }}
      >
        {board.map((side, at) => (
          <span
            key={at}
            className={`grid aspect-square place-items-center ${kind === 'four' ? 'rounded-full' : 'rounded-lg'} ${line.includes(at) ? 'bg-online/35 ring-online ring-2' : 'bg-field'}`}
          >
            {side !== null && (
              <span className="piece grid size-full place-items-center">
                <Piece side={side} />
              </span>
            )}
          </span>
        ))}
      </span>
      {children}
    </span>
  );
}

/** A game two people play in the chat, one move after the other. */
export default function GameCard({
  game,
  me,
  other,
  disabled,
  mayAsk,
  onMove,
  onGiveUp,
  onAgain,
}: {
  game: Game;
  me: string;
  /** Who it is with, in a chat of two. */
  other?: string;
  disabled: boolean;
  /** May they start another one here? */
  mayAsk: boolean;
  /** True when the server took it. */
  onMove: (place: number) => Promise<boolean>;
  onGiveUp: () => void;
  onAgain: (kind: GameKind) => void;
}) {
  const { kind, players, board, moves, turn, end, line } = game;
  /** Your move shows at once, before the server has it. */
  const [tried, setTried] = useState<{ at: number; moves: number } | null>(
    null,
  );
  const waits = tried?.moves === moves;
  const shown = waits
    ? board.map((side, at) => (at === tried.at ? turn : side))
    : board;
  const active = !disabled && !waits && mayMove(game, me);
  const playing = players.some(({ username }) => username === me);

  const move = async (place: number) => {
    const at = landing(game, place);
    if (at === null) return;
    setTried({ at, moves });
    if (!(await onMove(place))) setTried(null);
  };
  const whose = (side: Side | null) =>
    side === null
      ? 'empty'
      : players[side]?.username === me
        ? 'you'
        : (players[side]?.name ?? 'the other player');
  const labelOf = (place: number) => {
    if (kind === 'three') {
      const row = Math.floor(place / 3) + 1;
      return `Row ${row}, column ${(place % 3) + 1}: ${whose(shown[place]!)}`;
    }
    const pieces = shown
      .filter((side, at) => at % COLUMNS.four === place && side !== null)
      .reverse();
    return `Column ${place + 1}: ${pieces.map(whose).join(', ') || 'empty'}`;
  };

  return (
    <div className={`${kind === 'three' ? 'w-60' : 'w-72'} max-w-full p-3`}>
      <p className="font-semibold">{GAMES[kind].name}</p>
      <p
        className="mt-0.5 mb-2.5 text-sm"
        role={playing && !end ? 'status' : undefined}
      >
        {gameState(game, me, other)}
      </p>
      <div role="group" aria-label={`Board of ${GAMES[kind].name}`}>
        <Board kind={kind} board={shown} line={line}>
          <span
            className="absolute inset-1.5 grid gap-1"
            style={{ gridTemplateColumns: `repeat(${COLUMNS[kind]}, 1fr)` }}
          >
            {Array.from(
              { length: kind === 'three' ? 9 : COLUMNS.four },
              (_, place) => (
                <button
                  key={place}
                  className="enabled:hover:bg-brand/18 rounded-lg transition-colors"
                  aria-label={labelOf(place)}
                  disabled={!active || landing(game, place) === null}
                  onClick={() => void move(place)}
                />
              ),
            )}
          </span>
        </Board>
      </div>
      <ul aria-label="Players" className="mt-2.5 space-y-1 text-sm">
        {([0, 1] as const).map((side) => (
          <li
            key={side}
            className={`flex items-center gap-2 ${turn === side ? 'font-bold' : ''}`}
          >
            <Piece side={side} small />
            <span className="truncate">
              {players[side]
                ? players[side].username === me
                  ? 'You'
                  : players[side].name
                : (other && (players[0]!.username === me ? other : 'You')) ||
                  'Nobody yet'}
            </span>
          </li>
        ))}
      </ul>
      {end
        ? mayAsk && (
            <button
              className="card-button mt-2.5"
              onClick={() => onAgain(kind)}
            >
              Play again
            </button>
          )
        : playing && (
            <button className="card-button mt-2.5" onClick={onGiveUp}>
              {players[1] ? 'Give up' : 'Cancel game'}
            </button>
          )}
    </div>
  );
}
