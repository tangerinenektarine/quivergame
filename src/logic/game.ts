import { parseBoard, tapArrow, type Board, type TapResult } from './rules.ts';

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

  /** Plays saved taps again, stopping at the first that no longer fits the rules. */
  replay(taps: readonly number[]): void {
    this.restart();
    for (const id of taps) if (this.tap(id).kind !== 'left') return;
  }
}
