/**
 * Plays the built game from start to finish in a phone-sized browser.
 *   npm run build && npm run play [-- folder-for-screenshots]
 * Needs Playwright with Chromium; it is not a dependency of the game.
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { LEVELS } from '../src/levels.ts';
import { Game } from '../src/logic/game.ts';
import { movableArrows, parseBoard, tapArrow } from '../src/logic/rules.ts';
import { solve } from '../src/logic/solver.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const shots = process.argv[2];
const page_url = new URL('../docs/index.html', import.meta.url).href;
const browser = await chromium.launch();
const errors = [];

async function open(options = {}, setup) {
  const context = await browser.newContext({
    viewport: { width: 375, height: 667 },
    hasTouch: true,
    isMobile: true,
    ...options,
  });
  if (setup) await context.addInitScript(setup);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('request', (r) => /^https?:/.test(r.url()) && errors.push(`network: ${r.url()}`));
  await page.goto(page_url);
  return page;
}
const shot = async (page, name) => shots && page.screenshot({ path: `${shots}/${name}.png` });
const arrow = (page, id) => page.locator(`.arrow[data-id="${id}"]:not(.leaving)`);
const count = (page) => page.locator('.arrow:not(.leaving)').count();
const pickLevel = async (page, n) => {
  await page.click('#open-levels');
  await page.click(`#level-list li:nth-child(${n}) button`);
};

// Each part has its own browser profile, so they can run side by side.

/** On level 3, arrow 0 is blocked by arrow 1: it must glow, then go back to normal. */
async function checkBlocked(page, name = 'blocked') {
  const hint = await page.textContent('#message');
  await arrow(page, 0).tap();
  const glowing = page.locator('.in-the-way');
  assert.equal(await glowing.count(), 1);
  assert.equal(await glowing.getAttribute('data-id'), '1');
  assert.match(await page.textContent('#message'), /in the way/);
  await page.waitForTimeout(150);
  await shot(page, name);
  const strength = () =>
    page.evaluate(() => Number(getComputedStyle(document.querySelector('.in-the-way'), '::after').opacity));
  assert.equal(await strength(), 1);
  await page.waitForTimeout(900);
  const faded = await strength();
  assert(faded > 0 && faded < 1, `the glow should be fading, but is at ${faded}`);
  await shot(page, `${name}-fading`);
  // Hitting the same arrow again starts the glow over.
  await arrow(page, 0).tap();
  assert.equal(await strength(), 1);
  await glowing.waitFor({ state: 'detached', timeout: 4000 });
  await page.waitForFunction((t) => document.querySelector('#message').textContent === t, hint);
  // Undo, restart or another arrow leaving must not strand a glow.
  await arrow(page, 0).tap();
  await arrow(page, 2).tap();
  assert.equal(await glowing.count(), 0);
  assert.equal(await page.textContent('#message'), hint);
  await page.tap('#undo');
}

/** Every level by touch, checking size and fit on the way. */
async function playAllLevels() {
  const page = await open();
  for (const [i, level] of LEVELS.entries()) {
    assert.equal(await page.textContent('#level-name'), level.name);
    await page.waitForTimeout(100);
    await shot(page, `level-${i + 1}`);
    const box = await page.locator('#board').boundingBox();
    assert(box.x >= 0 && box.x + box.width <= 375, `level ${i + 1} is too wide`);
    const target = await page.locator('.arrow').first().boundingBox();
    assert(target.width >= 44, `level ${i + 1} arrows are too small to tap: ${target.width}`);
    for (const id of solve(parseBoard(level.layout))) await arrow(page, id).tap();
    await page.waitForSelector('#won[open]');
    if (i === 0) await shot(page, 'won');
    if (i < LEVELS.length - 1) await page.tap('#next');
  }
  await shot(page, 'all-won');
  await page.tap('#next');
  await page.waitForSelector('#levels[open]');
  assert.equal(await page.locator('#level-list .cleared').count(), LEVELS.length);
  await shot(page, 'levels');
  console.log(`Cleared all ${LEVELS.length} levels by touch`);
}

/** Blocked, turn, stuck, undo, restart, and coming back later. */
async function useControls() {
  const page = await open();
  await pickLevel(page, 3);
  await checkBlocked(page);
  assert.equal(await count(page), 3);
  await page.waitForTimeout(400);
  await arrow(page, 2).tap();
  await page.waitForTimeout(170);
  await shot(page, 'leaving');
  assert.equal(await arrow(page, 0).getAttribute('data-dir'), '2');
  await page.reload();
  assert.equal(await count(page), 2, 'the unfinished level should come back');
  await page.tap('#undo');
  assert.equal(await count(page), 3);
  assert.equal(await arrow(page, 0).getAttribute('data-dir'), '1');
  await arrow(page, 2).tap();
  await arrow(page, 0).tap();
  await page.tap('#restart');
  assert.equal(await count(page), 3);

  // Undo while the winning arrow is still flying: no "cleared" message may appear.
  for (const id of [2, 0, 1]) await arrow(page, id).tap();
  await page.tap('#undo');
  await page.waitForTimeout(700);
  assert.equal(await page.locator('#won[open]').count(), 0);
  assert.equal(await count(page), 1);

  // Tap whatever is free until a level gets stuck.
  let stuck = false;
  for (let attempt = 0; attempt < 30 && !stuck; attempt++) {
    await pickLevel(page, 5);
    if (await page.isEnabled('#restart')) await page.tap('#restart');
    for (let i = 0; i < 40 && !stuck; i++) {
      const all = page.locator('.arrow:not(.leaving)');
      const n = await all.count();
      if (n === 0) break;
      await all.nth(Math.floor(Math.random() * n)).tap();
      stuck = await page.locator('#message.alert').isVisible();
    }
    if (!stuck && (await count(page)) === 0) {
      await page.waitForSelector('#won[open]');
      await page.tap('#again');
    }
  }
  assert(stuck, 'never saw the stuck message');
  await page.waitForTimeout(500);
  await shot(page, 'stuck');
  console.log('Blocked, turning, undo, restart, stuck and resume work');
}

/** Storage blocked: still playable, and says so. */
async function playWithoutStorage() {
  const blocked = await open({}, () => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('blocked');
      },
    });
  });
  for (const id of solve(parseBoard(LEVELS[0].layout))) await arrow(blocked, id).tap();
  await blocked.waitForSelector('#won[open]');
  await blocked.tap('#next');
  await blocked.tap('#open-levels');
  assert.match(await blocked.textContent('#levels-note'), /not saving/);
  console.log('Works with storage blocked');
}

/** Mouse and keyboard on a computer, dark theme, reduced motion, small phone. */
async function playElsewhere() {
  const desk = await open({
    viewport: { width: 1280, height: 800 },
    isMobile: false,
    hasTouch: false,
    colorScheme: 'dark',
  });
  await pickLevel(desk, 10);
  await shot(desk, 'desktop-dark');
  await arrow(desk, solve(parseBoard(LEVELS[9].layout))[0]).click();
  assert.equal(await count(desk), 16);
  await pickLevel(desk, 1);
  await arrow(desk, 0).focus();
  for (let i = 0; i < 3; i++) await desk.keyboard.press('Enter');
  await desk.waitForSelector('#won[open]');
  const small = await open({
    viewport: { width: 320, height: 568 },
    colorScheme: 'dark',
    reducedMotion: 'reduce',
  });
  await pickLevel(small, 3);
  await checkBlocked(small, 'blocked-calm');
  await pickLevel(small, 10);
  await shot(small, 'small-dark');
  await arrow(small, solve(parseBoard(LEVELS[9].layout))[0]).tap();
  assert.equal(await count(small), 16);
  assert(await small.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  console.log('Mouse, keyboard, dark theme, reduced motion and a 320px phone work');
}

/** Hints alone clear a level; on a lost board they offer the way back. */
async function useHints(options, name) {
  const page = await open(options);
  await pickLevel(page, 5);
  const hinted = page.locator('.hinted');
  await page.tap('#hint');
  await page.waitForTimeout(150);
  await shot(page, `${name}-tap`);
  const total = await count(page);
  while ((await count(page)) > 0) {
    if ((await hinted.count()) === 0) await page.tap('#hint');
    assert.equal(await page.textContent('#message'), 'Try the green arrow.');
    await hinted.tap();
    assert.equal(await hinted.count(), 0);
  }
  await page.waitForSelector('#won[open]');
  await page.tap('#again');

  // Lose on purpose, make one more tap if possible, then follow the offer.
  const game = new Game(LEVELS[4].layout);
  const tapBoth = async (id) => {
    game.tap(id);
    await arrow(page, id).tap();
  };
  const loses = ({ id }) => {
    const result = tapArrow(game.board, id);
    return result.kind === 'left' && solve(result.board) === null;
  };
  while (solve(game.board)) {
    const free = movableArrows(game.board);
    await tapBoth((free.find(loses) ?? free[0]).id);
  }
  const extra = movableArrows(game.board)[0];
  if (extra) await tapBoth(extra.id);
  assert.equal(game.hint()?.kind, 'lost');
  await page.tap('#hint');
  assert.match(await page.textContent('#message'), /can’t be cleared from here/);
  assert.equal(await page.textContent('#hint'), `Undo ${game.hint().undo}`);
  await page.waitForTimeout(500);
  await shot(page, `${name}-lost`);
  await page.tap('#hint');
  assert.equal(await count(page), total - game.taps.length + game.hint().undo);
  assert.equal(await page.textContent('#hint'), 'Hint');
  await page.tap('#hint');
  assert.equal(await hinted.count(), 1);

  // By keyboard, the hint moves you to the arrow.
  const before = await count(page);
  await page.focus('#hint');
  await page.keyboard.press('Enter');
  assert(await page.evaluate(() => document.activeElement.classList.contains('hinted')));
  await page.keyboard.press('Enter');
  assert.equal(await count(page), before - 1);
  console.log(`Hints work (${name})`);
}

/** Counts the sounds that are started, since nobody is listening. */
async function useSound() {
  const page = await open({}, () => {
    window.started = 0;
    for (const type of [OscillatorNode, AudioBufferSourceNode]) {
      const start = type.prototype.start;
      type.prototype.start = function (...args) {
        window.started++;
        return start.apply(this, args);
      };
    }
  });
  const heard = () => page.evaluate(() => window.started);
  const expectSounds = async (count, what) => {
    const before = await heard();
    await what();
    assert.equal((await heard()) - before, count);
  };
  await pickLevel(page, 3);
  assert.equal(await heard(), 0, 'nothing may sound before the first tap on the board');
  await expectSounds(2, () => arrow(page, 0).tap()); // thud
  await expectSounds(3, () => arrow(page, 2).tap()); // string, whoosh and one turn
  await expectSounds(2, () => arrow(page, 0).tap());
  await expectSounds(6, async () => {
    await arrow(page, 1).tap();
    await page.waitForSelector('#won[open]'); // plus a four-note fanfare
  });
  await page.tap('#again');
  await page.tap('#sound');
  await shot(page, 'muted');
  await expectSounds(0, () => arrow(page, 2).tap());
  await page.reload();
  assert.equal(await page.getAttribute('#sound', 'aria-pressed'), 'false');
  await expectSounds(0, () => arrow(page, 0).tap());
  await expectSounds(2, () => page.tap('#sound'));

  // A browser without audio must not break the game.
  const silent = await open({}, () => {
    delete window.AudioContext;
  });
  await arrow(silent, 0).tap();
  assert.equal(await count(silent), 2);
  console.log('Sound, mute and playing without audio work');
}

await Promise.all([
  useSound(),
  useHints({}, 'hint'),
  useHints({ viewport: { width: 320, height: 568 }, reducedMotion: 'reduce', colorScheme: 'dark' }, 'hint-small'),
  playAllLevels(),
  useControls(), playWithoutStorage(), playElsewhere()]);
await browser.close();
assert.deepEqual(errors, [], 'errors in the browser');
console.log(`No errors and no network requests (${fileURLToPath(page_url)})`);
