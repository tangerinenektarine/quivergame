import { isWon, movableArrows, RULES, tapArrow, type Board, type Rules } from './rules.ts';

/**
 * Which way an arrow points depends only on which neighbours have left, not on
 * the order they left in. So "the set of arrows still here" identifies a position.
 */
const positionKey = (board: Board): string => board.arrows.map((a) => a.id).join();

function play(board: Board, id: number, rules: Rules): Board {
  const result = tapArrow(board, id, rules);
  if (result.kind !== 'left') throw new Error(`Arrow ${id} cannot leave`);
  return result.board;
}

/** Arrow ids to tap in order, or null if the board cannot be cleared. */
export function solve(start: Board, rules: Rules = RULES): number[] | null {
  const deadEnds = new Set<string>();
  const search = (board: Board): number[] | null => {
    if (isWon(board)) return [];
    const key = positionKey(board);
    if (deadEnds.has(key)) return null;
    for (const arrow of movableArrows(board)) {
      const rest = search(play(board, arrow.id, rules));
      if (rest) return [arrow.id, ...rest];
    }
    deadEnds.add(key);
    return null;
  };
  return search(start);
}

/**
 * The chance that tapping any free arrow at random clears the board.
 * 1 means it cannot go wrong; close to 0 means the order really matters.
 */
export function luckyWinChance(start: Board, rules: Rules = RULES): number {
  const known = new Map<string, number>();
  const chance = (board: Board): number => {
    if (isWon(board)) return 1;
    const key = positionKey(board);
    const cached = known.get(key);
    if (cached !== undefined) return cached;
    const free = movableArrows(board);
    let total = 0;
    for (const arrow of free) total += chance(play(board, arrow.id, rules));
    const result = free.length ? total / free.length : 0;
    known.set(key, result);
    return result;
  };
  return chance(start);
}
