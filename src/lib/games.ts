import type { Game, GameKind, Side } from './types';

export const GAMES: Record<GameKind, { name: string; rules: string }> = {
  three: { name: 'Tic-tac-toe', rules: 'Three in a row wins.' },
  four: {
    name: 'Four in a row',
    rules: 'Pieces fall down. Four in a row wins.',
  },
};
export const COLUMNS: Record<GameKind, number> = { three: 3, four: 7 };

/** The field a piece ends up in, or null when there is no room. The server checks it too. */
export function landing({ kind, board }: Game, place: number): number | null {
  if (kind === 'three') return board[place] === null ? place : null;
  for (
    let at = board.length - COLUMNS.four + place;
    at >= 0;
    at -= COLUMNS.four
  ) {
    if (board[at] === null) return at;
  }
  return null;
}

/** Whether it is this person's move. Anyone but the one who asked may make the first. */
export function mayMove({ players, turn }: Game, me: string): boolean {
  if (turn === null) return false;
  const next = players[turn];
  return next ? next.username === me : players[0]!.username !== me;
}

/** How a game stands, as this person would say it. `other` is the only one it can be with. */
export function gameState(game: Game, me: string, other?: string): string {
  const { players, turn, end, winner } = game;
  const [host, guest] = players;
  const nameOf = (username: string | null) =>
    players.find((one) => one.username === username)?.name;
  if (end === 'draw') return 'Nobody won';
  if (end === 'won') {
    return winner === me ? 'You won!' : `${nameOf(winner) ?? 'Someone'} won`;
  }
  if (end) {
    if (!winner) return 'This game was stopped';
    if (winner === me) return 'You won. The other player gave up';
    const loser = players.find((one) => one.username !== winner);
    return loser?.username === me
      ? 'You gave up'
      : `${loser?.name ?? 'Someone'} gave up`;
  }
  if (!guest) {
    if (host!.username !== me) {
      return `Make a move to play with ${host!.name}`;
    }
    return other
      ? `${other} plays first`
      : 'Waiting for someone to play with you';
  }
  const next = players[turn as Side]!;
  return next.username === me ? 'Your turn' : `${next.name}’s turn`;
}
