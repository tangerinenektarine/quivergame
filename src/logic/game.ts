import { isWon, parseBoard, tapArrow, type Board, type TapResult } from './rules.ts';
import { solve } from './solver.ts';

export type Hint =
  /** This arrow is the next step of a solution. */
  | { readonly kind: 'tap'; readonly id: number }
  /** The board cannot be cleared from here, but can after undoing this many taps. */
  | { readonly kind: 'lost'; readonly undo: number };

/** One attempt at a level, with undo. */
export class Game {
  private readonly start: Board;
  private past: { board: Board; tapped: number }[] = [];
  board: Board;

  constructor(layout: readonly string[]) {
    this.start = parseBoard(layout);
    this.board = this.start;
  }

  get taps(): number[] {
    return this.past.map((step) => step.tapped);
  }

  tap(id: number): TapResult {
    const result = tapArrow(this.board, id);
    if (result.kind === 'left') {
      this.past.push({ board: this.board, tapped: id });
      this.board = result.board;
    }
    return result;
  }

  undo(): boolean {
    const step = this.past.pop();
    if (!step) return false;
    this.board = step.board;
    return true;
  }

  restart(): void {
    this.past = [];
    this.board = this.start;
  }

  /** Null when there is nothing left to do, or the level itself cannot be cleared. */
  hint(): Hint | null {
    if (isWon(this.board)) return null;
    const next = solve(this.board)?.[0];
    if (next !== undefined) return { kind: 'tap', id: next };
    for (let undo = 1; undo <= this.past.length; undo++) {
      if (solve(this.past[this.past.length - undo]!.board)) return { kind: 'lost', undo };
    }
    return null;
  }

  /** Plays saved taps again, stopping at the first that no longer fits the rules. */
  replay(taps: readonly number[]): void {
    this.restart();
    for (const id of taps) if (this.tap(id).kind !== 'left') return;
  }
}
