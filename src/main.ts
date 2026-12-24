import './ui/style.css';
import { LEVELS } from './levels.ts';
import { Game } from './logic/game.ts';
import { isStuck, isWon } from './logic/rules.ts';
import { deviceStore, loadMuted, loadProgress, saveMuted, saveProgress } from './logic/storage.ts';
import { BLOCKER_SHOWN_MS, BoardView } from './ui/board-view.ts';
import { SoundPlayer } from './ui/sound.ts';

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const message = el('message');
const undoButton = el<HTMLButtonElement>('undo');
const restartButton = el<HTMLButtonElement>('restart');
const hintButton = el<HTMLButtonElement>('hint');
const soundButton = el<HTMLButtonElement>('sound');
const levelsDialog = el<HTMLDialogElement>('levels');
const wonDialog = el<HTMLDialogElement>('won');

const store = deviceStore();
const saved = loadProgress(store);
const cleared = new Set(saved.cleared.filter((id) => LEVELS.some((level) => level.id === id)));
const sounds = new SoundPlayer(loadMuted(store));
let canSave = store !== null;
let messageTimer = 0;
/** After a hint says the board is lost: how many taps the Hint button will undo. */
let offeredUndo = 0;

let index = Math.max(0, LEVELS.findIndex((level) => level.id === saved.current));
let game = new Game(currentLevel().layout);
const view = new BoardView(el('board'), tap);

function currentLevel() {
  return LEVELS[index]!;
}

function save(): void {
  const { id, layout } = currentLevel();
  const attempt = isWon(game.board) ? null : { layout: layout.join('/'), taps: game.taps };
  canSave = saveProgress(store, { current: id, cleared: [...cleared], attempt });
}

/** Everything around the board that depends on the position. */
function refresh(): void {
  clearTimeout(messageTimer);
  const stuck = isStuck(game.board);
  const started = game.taps.length > 0;
  message.classList.toggle('alert', stuck);
  message.textContent = stuck
    ? 'No arrow can leave now. Undo a few steps, or restart.'
    : isWon(game.board)
      ? 'Level cleared!'
      : currentLevel().hint;
  undoButton.disabled = !started;
  restartButton.disabled = !started;
  undoButton.classList.toggle('nudge', stuck);
  hintButton.disabled = isWon(game.board);
  offerUndo(0);
}

function offerUndo(steps: number): void {
  offeredUndo = steps;
  hintButton.textContent = steps ? `Undo ${steps}` : 'Hint';
  hintButton.classList.toggle('nudge', steps > 0);
}

/** `focus` moves keyboard players to the suggested arrow. */
function showHint(focus: boolean): void {
  const hint = game.hint();
  if (!hint) return;
  refresh();
  if (hint.kind === 'tap') {
    view.hint(hint.id, focus);
    message.textContent = 'Try the green arrow.';
    return;
  }
  undoButton.classList.remove('nudge');
  message.classList.add('alert');
  message.textContent =
    hint.undo === 1
      ? 'This can’t be cleared from here. Undo 1 step to get back on track.'
      : `This can’t be cleared from here. Undo ${hint.undo} steps to get back on track.`;
  offerUndo(hint.undo);
}

function openLevel(next: number, taps: readonly number[] = []): void {
  index = next;
  const level = currentLevel();
  game = new Game(level.layout);
  game.replay(taps);
  el('level-name').textContent = level.name;
  el('level-count').textContent = `Level ${index + 1} of ${LEVELS.length}`;
  view.show(game.board);
  refresh();
  save();
}

function tap(id: number): void {
  const arrow = game.board.arrows.find((a) => a.id === id);
  if (!arrow) return;
  const result = game.tap(id);
  if (result.kind === 'blocked') {
    view.blocked(arrow, result.blocker);
    sounds.play({ kind: 'blocked' });
    // "No arrow can leave" matters more than which arrow is in the way.
    if (!isStuck(game.board)) {
      message.textContent = 'The glowing arrow is in the way.';
      clearTimeout(messageTimer);
      messageTimer = window.setTimeout(refresh, BLOCKER_SHOWN_MS);
    }
  }
  if (result.kind !== 'left') return;
  sounds.play({ kind: 'leave', turns: result.turned.length });

  const won = isWon(result.board);
  if (won) cleared.add(currentLevel().id);
  refresh();
  save();
  void view.leave(arrow, result).then(() => {
    // Undo may have been pressed while the last arrow was still flying.
    if (won && game.board === result.board && !levelsDialog.open) showWon();
  });
}

function showWon(): void {
  const last = index === LEVELS.length - 1;
  const all = LEVELS.every((level) => cleared.has(level.id));
  el('won-title').textContent = all ? 'Every level cleared!' : 'Level cleared!';
  el('won-text').textContent = all
    ? 'You have finished the whole prototype.'
    : `${cleared.size} of ${LEVELS.length} levels done.`;
  el('next').textContent = last || all ? 'Choose a level' : 'Next level';
  sounds.play({ kind: 'won' });
  wonDialog.showModal();
}

function showLevels(): void {
  el('levels-note').textContent = canSave
    ? `${cleared.size} of ${LEVELS.length} levels cleared`
    : 'This browser is not saving progress, so it will be lost when you close the page.';
  el('level-list').replaceChildren(
    ...LEVELS.map((level, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = `${i + 1}. ${level.name}`;
      if (cleared.has(level.id)) {
        button.className = 'cleared';
        const note = document.createElement('small');
        note.textContent = 'Cleared';
        button.append(note);
      }
      if (i === index) button.setAttribute('aria-current', 'true');
      button.addEventListener('click', () => {
        levelsDialog.close();
        // Choosing the level you are already on keeps your place in it.
        if (i !== index || isWon(game.board)) openLevel(i);
      });
      const item = document.createElement('li');
      item.append(button);
      return item;
    }),
  );
  levelsDialog.showModal();
}

undoButton.addEventListener('click', () => {
  if (!game.undo()) return;
  view.sync(game.board);
  refresh();
  save();
});
restartButton.addEventListener('click', () => {
  game.restart();
  view.sync(game.board);
  refresh();
  save();
});
hintButton.addEventListener('click', (event) => {
  if (!offeredUndo) {
    showHint(event.detail === 0);
    return;
  }
  for (let i = offeredUndo; i > 0; i--) game.undo();
  view.sync(game.board);
  refresh();
  save();
});
function showSound(): void {
  soundButton.setAttribute('aria-pressed', String(!sounds.muted));
}
soundButton.addEventListener('click', () => {
  sounds.muted = !sounds.muted;
  saveMuted(store, sounds.muted);
  showSound();
  // Confirms that sound works, and how loud it is.
  sounds.play({ kind: 'leave', turns: 0 });
});
showSound();
el('open-levels').addEventListener('click', showLevels);
el('close-levels').addEventListener('click', () => levelsDialog.close());
el('again').addEventListener('click', () => {
  wonDialog.close();
  openLevel(index);
});
el('next').addEventListener('click', () => {
  const choose = el('next').textContent !== 'Next level';
  wonDialog.close();
  if (choose) showLevels();
  else openLevel(index + 1);
});

const resumes = saved.attempt?.layout === currentLevel().layout.join('/');
openLevel(index, resumes ? saved.attempt?.taps : []);
