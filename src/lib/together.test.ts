import { describe, expect, it } from 'vitest';
import { chatText } from './chatFile';
import { gameState, landing, mayMove } from './games';
import { withUser } from './messages';
import { money, sharesOf, toHundredths } from './money';
import type { Game, Message, Side, User } from './types';

const person = (username: string, name: string): User => ({
  username,
  name,
  avatar: null,
  status: '',
});
const ann = person('ann', 'Ann');
const bob = person('bob', 'Bob');
const game = (values: Partial<Game> = {}): Game => ({
  kind: 'three',
  players: [ann, bob],
  board: Array<Side | null>(9).fill(null),
  moves: 0,
  turn: 0,
  end: null,
  winner: null,
  line: [],
  ...values,
});

describe('games', () => {
  it('lets a piece fall to the lowest free place', () => {
    const board = Array<Side | null>(42).fill(null);
    board[38] = 0;
    expect(landing(game({ kind: 'four', board }), 3)).toBe(31);
    expect(landing(game({ kind: 'four', board }), 0)).toBe(35);
    for (let at = 3; at < 42; at += 7) board[at] = 1;
    expect(landing(game({ kind: 'four', board }), 3)).toBeNull();
  });

  it('knows whose move it is', () => {
    const asked = game({ players: [ann], turn: 1 });
    expect(mayMove(asked, 'ann')).toBe(false);
    expect(mayMove(asked, 'cat')).toBe(true);
    expect(mayMove(game(), 'ann')).toBe(true);
    expect(mayMove(game(), 'cat')).toBe(false);
    expect(mayMove(game({ turn: null, end: 'draw' }), 'ann')).toBe(false);
  });

  it('says how it stands to each of them', () => {
    expect(gameState(game(), 'ann')).toBe('Your turn');
    expect(gameState(game(), 'cat')).toBe('Ann’s turn');
    const won = game({ turn: null, end: 'won', winner: 'bob' });
    expect(gameState(won, 'bob')).toBe('You won!');
    expect(gameState(won, 'ann')).toBe('Bob won');
    const stopped = game({ turn: null, end: 'stopped', winner: 'bob' });
    expect(gameState(stopped, 'ann')).toBe('You gave up');
    expect(gameState(stopped, 'cat')).toBe('Ann gave up');
    const asked = game({ players: [ann], turn: 1 });
    expect(gameState(asked, 'ann')).toContain('Waiting');
    expect(gameState(asked, 'ann', 'Bob')).toBe('Bob plays first');
  });
});

describe('money', () => {
  it('reads what people write', () => {
    for (const [text, units] of [
      ['1250.50', 125050],
      ['1,250.50', 125050],
      ['1.250,5', 125050],
      ['12,5', 1250],
      ['1 000', 100000],
      ['.5', 50],
      ['0', null],
      ['', null],
      ['.', null],
      ['1.234', null],
      ['12 pounds', null],
      ['-4', null],
    ] as const) {
      expect([text, toHundredths(text)]).toEqual([text, units]);
    }
    expect(toHundredths('1,250')).toBe(125000);
    expect(toHundredths('1,50,000')).toBe(15000000);
    expect(toHundredths('12,34')).toBe(1234);
  });

  it('shows it and divides it without losing anything', () => {
    expect(money(125050, 'USD')).toContain('1,250.50');
    // The same in every browser, also where the currency has no decimals in daily life.
    expect(money(33334, 'PKR')).toContain('333.34');
    expect(money(150000, 'JPY')).toMatch(/1,500$/);
    expect(sharesOf(1000, 3)).toEqual([334, 333, 333]);
  });
});

it('shows a new name in every part of a message', () => {
  const dan = person('dan', 'Dan');
  const message = {
    sender: 'ann',
    name: 'Ann',
    replyTo: { sender: 'ann', name: 'Ann' },
    bill: { payer: ann, shares: [{ user: ann }, { user: bob }] },
  } as unknown as Message;
  const now = withUser(message, { ...ann, name: 'Anna' });
  expect(JSON.stringify(now)).not.toContain('"Ann"');
  expect(now.bill!.shares[1]!.user).toBe(bob);
  expect(withUser(message, dan)).toEqual(message);
});

it('writes a chat as text', () => {
  const at = (minute: number) => new Date(2026, 0, 5, 12, minute).toISOString();
  const message = (values: Partial<Message>) =>
    ({ name: 'Ann', content: '', createdAt: at(1), ...values }) as Message;
  const text = chatText(
    'Lunch',
    [
      message({ content: 'Hello\nyou: two' }),
      message({ content: 'gone', deleted: true }),
      message({
        content: 'My flat',
        once: { opened: true, openUntil: null },
      }),
      message({
        content: 'Pizza',
        createdAt: at(2),
        bill: {
          amount: 1000,
          currency: 'USD',
          payer: ann,
          shares: [
            { user: ann, amount: 500, paid: true },
            { user: bob, amount: 500, paid: false },
          ],
        },
      }),
    ],
    'ann',
    false,
  );
  const lines = text.split('\r\n');
  expect(lines[0]).toBe('\uFEFFLunch');
  expect(lines[2]).toBe('Only the newest 4 messages');
  expect(text).toMatch(/Ann: Hello\r\nyou: two\r\n/);
  expect(text).not.toContain('gone');
  expect(text).toContain('My flat');
  expect(text).toMatch(
    /Ann: Bill: Pizza\r\n {4}- Ann paid the bill\r\n {4}- Ann: \$5, paid\r\n {4}- Bob: \$5, not paid yet/,
  );
});
