/**
 * Finds arrow directions for a shape, so new levels can be made quickly.
 *   npm run design -- 0.2 "##.#/####/.##."
 * The number is the wanted chance of winning by random tapping (lower = harder);
 * the shape uses # for an arrow and . for an empty cell, rows split by /.
 * Only suggests levels that can be solved AND that need the turning twist.
 */
import { movableArrows, parseBoard } from '../src/logic/rules.ts';
import { luckyWinChance, solve } from '../src/logic/solver.ts';

const [target = '0.2', shape = '###/#.#/###'] = process.argv.slice(2);
const wanted = Number(target);
let best = Infinity;
for (let i = 0; i < 4000; i++) {
  const layout = shape.replace(/#/g, () => '^>v<'[Math.floor(Math.random() * 4)]!).split('/');
  const board = parseBoard(layout);
  if (movableArrows(board).length < 2 || solve(board, { neighbourTurns: 0 })) continue;
  const chance = luckyWinChance(board);
  if (chance === 0) continue;
  const miss = Math.abs(Math.log(chance / wanted));
  if (miss < best) {
    best = miss;
    console.log(chance.toFixed(4), JSON.stringify(layout));
  }
  if (best < 0.03) break;
}
