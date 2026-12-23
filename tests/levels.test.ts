import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels.ts';
import { Game } from '../src/logic/game.ts';
import { isWon, parseBoard, tapArrow } from '../src/logic/rules.ts';
import { luckyWinChance, solve } from '../src/logic/solver.ts';

describe.each(LEVELS.map((level, i) => ({ ...level, number: i + 1 })))(
  'level $number: $name',
  ({ layout, number }) => {
    it('can be cleared under the real rules', () => {
      const solution = solve(parseBoard(layout));
      expect(solution).not.toBeNull();
      // Do not trust the solver: play its answer in the actual game.
      const game = new Game(layout);
      for (const id of solution!) expect(game.tap(id).kind).toBe('left');
      expect(isWon(game.board)).toBe(true);
    });

    it('fits a phone', () => {
      expect(layout.length).toBeLessThanOrEqual(6);
      expect(layout[0]!.length).toBeLessThanOrEqual(6);
    });

    if (number <= 2) {
      it('teaches the basics without any turning', () => {
        const board = parseBoard(layout);
        const beside = board.arrows.some((a) =>
          board.arrows.some((b) => Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1),
        );
        expect(beside).toBe(false);
      });
    } else {
      it('cannot be cleared without the turning twist', () => {
        expect(solve(parseBoard(layout), { neighbourTurns: 0 })).toBeNull();
      });
    }
  },
);

describe('the set of levels', () => {
  it('has unique ids', () => {
    expect(new Set(LEVELS.map((l) => l.id)).size).toBe(LEVELS.length);
  });

  it('gets less forgiving from level 3 on', () => {
    const chances = LEVELS.slice(2).map((l) => luckyWinChance(parseBoard(l.layout)));
    for (let i = 1; i < chances.length; i++) expect(chances[i]!).toBeLessThan(chances[i - 1]!);
  });
});

describe('the solver', () => {
  it('reports boards that cannot be cleared', () => {
    expect(solve(parseBoard(['>.<']))).toBeNull();
    expect(luckyWinChance(parseBoard(['>.<']))).toBe(0);
  });

  it('agrees with trying every order by brute force', () => {
    const clearable = (board: ReturnType<typeof parseBoard>): boolean =>
      isWon(board) ||
      board.arrows.some((a) => {
        const result = tapArrow(board, a.id);
        return result.kind === 'left' && clearable(result.board);
      });
    for (let n = 0; n < 4 ** 5; n++) {
      const s = [...Array(5)].map((_, i) => '^>v<'[Math.floor(n / 4 ** i) % 4]!);
      const board = parseBoard([`${s[0]}${s[1]}.`, `.${s[2]}${s[3]}`, `${s[4]}..`]);
      expect(solve(board) !== null).toBe(clearable(board));
    }
  });
});
