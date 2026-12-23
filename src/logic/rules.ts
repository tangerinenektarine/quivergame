/** The rules of Quiver. Nothing in this folder knows about the screen. */

/** 0 = up, 1 = right, 2 = down, 3 = left (clockwise order). */
export type Direction = 0 | 1 | 2 | 3;

export interface Arrow {
  readonly id: number;
  readonly row: number;
  readonly col: number;
  readonly dir: Direction;
}

export interface Board {
  readonly rows: number;
  readonly cols: number;
  readonly arrows: readonly Arrow[];
}

export interface Rules {
  /**
   * Clockwise quarter turns made by the arrows directly beside one that leaves.
   * 1 = the current twist, 3 = anticlockwise, 0 = no twist at all.
   */
  readonly neighbourTurns: number;
}

/** Change the twist here. The level tests then say which levels still work. */
export const RULES: Rules = { neighbourTurns: 1 };

export type TapResult =
  | { readonly kind: 'left'; readonly board: Board; readonly turned: readonly number[] }
  | { readonly kind: 'blocked'; readonly blocker: Arrow }
  | { readonly kind: 'missing' };

export const STEP: Readonly<Record<Direction, readonly [row: number, col: number]>> = {
  0: [-1, 0],
  1: [0, 1],
  2: [1, 0],
  3: [0, -1],
};

/** The nearest arrow in front of this one, or null if its way out is clear. */
export function findBlocker(board: Board, arrow: Arrow): Arrow | null {
  const [dr, dc] = STEP[arrow.dir];
  let nearest: Arrow | null = null;
  let nearestDistance = Infinity;
  for (const other of board.arrows) {
    const rows = other.row - arrow.row;
    const cols = other.col - arrow.col;
    const distance = rows * dr + cols * dc;
    const inLine = dr === 0 ? rows === 0 : cols === 0;
    if (inLine && distance > 0 && distance < nearestDistance) {
      nearest = other;
      nearestDistance = distance;
    }
  }
  return nearest;
}

export function tapArrow(board: Board, id: number, rules: Rules = RULES): TapResult {
  const arrow = board.arrows.find((a) => a.id === id);
  if (!arrow) return { kind: 'missing' };
  const blocker = findBlocker(board, arrow);
  if (blocker) return { kind: 'blocked', blocker };

  const turned: number[] = [];
  const arrows = board.arrows
    .filter((a) => a.id !== id)
    .map((a) => {
      const beside = Math.abs(a.row - arrow.row) + Math.abs(a.col - arrow.col) === 1;
      if (!beside || rules.neighbourTurns % 4 === 0) return a;
      turned.push(a.id);
      return { ...a, dir: ((a.dir + rules.neighbourTurns) % 4) as Direction };
    });
  return { kind: 'left', board: { ...board, arrows }, turned };
}

export const isWon = (board: Board): boolean => board.arrows.length === 0;

export const movableArrows = (board: Board): readonly Arrow[] =>
  board.arrows.filter((a) => !findBlocker(board, a));

/** Arrows remain, but none of them can leave. */
export const isStuck = (board: Board): boolean => !isWon(board) && movableArrows(board).length === 0;

const SYMBOLS = '^>v<';

/** Reads a level drawn with ^ > v < for arrows and . for empty cells. */
export function parseBoard(layout: readonly string[]): Board {
  const cols = layout[0]?.length ?? 0;
  const arrows: Arrow[] = [];
  layout.forEach((line, row) => {
    if (line.length !== cols) throw new Error(`Row ${row + 1} has a different width`);
    [...line].forEach((symbol, col) => {
      if (symbol === '.') return;
      const dir = SYMBOLS.indexOf(symbol);
      if (dir < 0) throw new Error(`Unknown symbol "${symbol}"`);
      arrows.push({ id: arrows.length, row, col, dir: dir as Direction });
    });
  });
  return { rows: layout.length, cols, arrows };
}
