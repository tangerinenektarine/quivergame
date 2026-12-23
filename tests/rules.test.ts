import { describe, expect, it } from 'vitest';
import { Game } from '../src/logic/game.ts';
import { LEVELS } from '../src/levels.ts';
import { isStuck, isWon, movableArrows, parseBoard, tapArrow, type Board } from '../src/logic/rules.ts';
import { solve } from '../src/logic/solver.ts';

const at = (board: Board, row: number, col: number) =>
  board.arrows.find((a) => a.row === row && a.col === col);
const idAt = (board: Board, row: number, col: number) => at(board, row, col)!.id;

describe('tapping an arrow', () => {
  it.each(['^', '>', 'v', '<'])('%s leaves an empty board', (symbol) => {
    const board = parseBoard(['...', `.${symbol}.`, '...']);
    expect(tapArrow(board, 0)).toMatchObject({ kind: 'left', board: { arrows: [] } });
  });

  it('is blocked by the nearest arrow in its path, even far away', () => {
    const board = parseBoard(['>..^v']);
    const result = tapArrow(board, 0);
    expect(result).toMatchObject({ kind: 'blocked', blocker: { col: 3 } });
  });

  it('ignores arrows behind it or in other rows', () => {
    const board = parseBoard(['v>..', '..^.']);
    expect(tapArrow(board, idAt(board, 0, 1)).kind).toBe('left');
  });

  it('turns only the direct neighbours, one quarter clockwise', () => {
    const board = parseBoard(['>^>', '<^v', '>v>']);
    // Clear the way up first so the centre can leave.
    const open = { ...board, arrows: board.arrows.filter((a) => a.row !== 0) };
    const result = tapArrow(open, idAt(open, 1, 1));
    if (result.kind !== 'left') throw new Error('should leave');
    expect(at(result.board, 1, 0)!.dir).toBe(0); // left -> up
    expect(at(result.board, 1, 2)!.dir).toBe(3); // down -> left
    expect(at(result.board, 2, 1)!.dir).toBe(3); // down -> left
    expect(at(result.board, 2, 0)!.dir).toBe(1); // diagonal: unchanged
    expect(at(result.board, 2, 2)!.dir).toBe(1);
    expect(result.turned).toHaveLength(3);
  });

  it('can have the twist switched off or reversed', () => {
    const board = parseBoard(['^>']);
    const right = (turns: number) => {
      const result = tapArrow(board, 0, { neighbourTurns: turns });
      return result.kind === 'left' ? result.board.arrows[0]!.dir : null;
    };
    expect(right(0)).toBe(1);
    expect(right(1)).toBe(2);
    expect(right(3)).toBe(0);
  });

  it('knows when nothing can move', () => {
    expect(isStuck(parseBoard(['>.<']))).toBe(true);
    expect(isStuck(parseBoard(['>.^']))).toBe(false);
    expect(isStuck(parseBoard(['...']))).toBe(false);
  });
});

describe('an attempt', () => {
  const layout = ['>.<', 'v..'];

  it('undoes one tap at a time, turns included', () => {
    const game = new Game(layout);
    const start = game.board;
    game.tap(2);
    const second = game.board;
    game.tap(0);
    expect(game.undo()).toBe(true);
    expect(game.board).toEqual(second);
    expect(game.undo()).toBe(true);
    expect(game.board).toEqual(start);
    expect(game.undo()).toBe(false);
  });

  it('hints lead all the way to a cleared board', () => {
    for (const level of LEVELS) {
      const game = new Game(level.layout);
      for (let hint = game.hint(); hint; hint = game.hint()) {
        if (hint.kind !== 'tap') throw new Error(`${level.name}: lost after following hints`);
        expect(game.tap(hint.id).kind).toBe('left');
      }
      expect(isWon(game.board)).toBe(true);
    }
  });

  it('a hint on a lost board says exactly how far to undo', () => {
    let lost = 0;
    for (const level of LEVELS) {
      const game = new Game(level.layout);
      // Always take the last free arrow: a poor plan that loses most levels.
      for (let free = movableArrows(game.board); free.length; free = movableArrows(game.board)) {
        game.tap(free[free.length - 1]!.id);
      }
      const hint = game.hint();
      if (hint?.kind !== 'lost') continue;
      lost++;
      for (let i = 1; i < hint.undo; i++) {
        game.undo();
        expect(solve(game.board)).toBeNull();
      }
      game.undo();
      expect(game.hint()?.kind).toBe('tap');
    }
    expect(lost).toBeGreaterThan(2);
  });

  it('has no hint for a cleared or impossible board', () => {
    expect(new Game(['...']).hint()).toBeNull();
    expect(new Game(['>.<']).hint()).toBeNull();
  });

  it('does not count a blocked tap as a step', () => {
    const game = new Game(layout);
    expect(game.tap(0).kind).toBe('blocked');
    expect(game.taps).toEqual([]);
  });

  it('restarts, and replays saved taps until one is not allowed', () => {
    const game = new Game(layout);
    game.replay([2, 0]);
    expect(game.board.arrows).toHaveLength(1);
    game.restart();
    expect(game.board.arrows).toHaveLength(3);
    game.replay([2, 99, 0]);
    expect(game.taps).toEqual([2]);
  });
});
