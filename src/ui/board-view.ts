import { STEP, type Arrow, type Board, type TapResult } from '../logic/rules.ts';

/** Drawn pointing up; the direction is added by turning it. */
const ARROW_SVG = `<svg viewBox="0 0 64 64" aria-hidden="true">
  <path d="M32 20V54" stroke="#20242c" stroke-width="11" stroke-linecap="round"/>
  <path d="M32 20V54" stroke="#c98a4b" stroke-width="5" stroke-linecap="round"/>
  <path class="feather" d="M32 38 21 46V59L32 52 43 59V46Z"/>
  <path class="feather" d="M32 5 52 30Q42 27 32 27 22 27 12 30Z"/>
</svg>`;

/** How long the arrow in the way glows after a blocked tap. */
export const BLOCKER_SHOWN_MS = 1600;

const DIRECTION_NAMES = ['up', 'right', 'down', 'left'] as const;

interface Sprite {
  readonly button: HTMLButtonElement;
  readonly svg: SVGElement;
  /** Total turn in degrees. It keeps growing so a turn never spins the long way round. */
  angle: number;
}

/** Draws a board and animates changes. It never decides what a tap does. */
export class BoardView {
  private readonly sprites = new Map<number, Sprite>();
  private readonly root: HTMLElement;
  private readonly onTap: (id: number) => void;
  private glowing: HTMLElement | null = null;
  private glowTimer = 0;

  constructor(root: HTMLElement, onTap: (id: number) => void) {
    this.root = root;
    this.onTap = onTap;
  }

  /** Shows a new level from scratch. */
  show(board: Board): void {
    this.glow(null);
    this.sprites.clear();
    this.root.replaceChildren();
    this.root.style.setProperty('--rows', String(board.rows));
    this.root.style.setProperty('--cols', String(board.cols));
    for (let row = 0; row < board.rows; row++) {
      for (let col = 0; col < board.cols; col++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        place(cell, row, col);
        this.root.append(cell);
      }
    }
    for (const arrow of board.arrows) this.add(arrow);
  }

  /** Moves the picture to another position of the same level (undo, restart). */
  sync(board: Board): void {
    this.glow(null);
    this.root.querySelectorAll('.leaving').forEach((el) => el.remove());
    for (const arrow of board.arrows) {
      if (this.sprites.has(arrow.id)) this.point(arrow);
      else this.flyIn(arrow);
    }
  }

  /** Slides an arrow away and turns its neighbours. Resolves once it is gone. */
  async leave(arrow: Arrow, result: Extract<TapResult, { kind: 'left' }>): Promise<void> {
    const sprite = this.sprites.get(arrow.id);
    if (!sprite) return;
    this.sprites.delete(arrow.id);
    this.glow(null);
    const { button } = sprite;
    const hadFocus = document.activeElement === button;
    button.classList.add('leaving');
    button.tabIndex = -1;
    if (hadFocus) this.focusNearest(arrow, result.board);

    for (const next of result.board.arrows) {
      if (!result.turned.includes(next.id)) continue;
      this.point(next);
      if (!calm()) this.sprites.get(next.id)?.button.animate(
        [{ scale: '1' }, { scale: '1.14' }, { scale: '1' }],
        { duration: 320, easing: 'ease-out' },
      );
    }

    await finished(button.animate(
      calm()
        ? [{ opacity: 1 }, { opacity: 0 }]
        : [
            { translate: '0 0' },
            { translate: shift(arrow, -7), offset: 0.18, easing: 'cubic-bezier(.5,0,.9,.6)' },
            { translate: shift(arrow, exitDistance()) },
          ],
      { duration: calm() ? 150 : 460, fill: 'forwards' },
    ));
    button.remove();
  }

  /**
   * The tapped arrow strains forward and quivers; the one in its way flinches and
   * glows red for a moment. The glow also shows with reduced motion.
   */
  blocked(arrow: Arrow, blocker: Arrow): void {
    const button = this.sprites.get(arrow.id)?.button;
    const other = this.sprites.get(blocker.id)?.button;
    this.glow(other ?? null);
    if (calm()) return;
    button?.animate(
      [
        { translate: '0 0', rotate: '0deg' },
        { translate: shift(arrow, 9), rotate: '0deg', offset: 0.2 },
        { translate: shift(arrow, 6), rotate: '-9deg', offset: 0.35 },
        { translate: shift(arrow, 5), rotate: '8deg', offset: 0.5 },
        { translate: shift(arrow, 3), rotate: '-6deg', offset: 0.65 },
        { translate: shift(arrow, 1), rotate: '4deg', offset: 0.8 },
        { translate: '0 0', rotate: '0deg' },
      ],
      { duration: 420, easing: 'ease-out' },
    );
    other?.animate(
      [{ scale: '1' }, { scale: '0.8' }, { scale: '1.08' }, { scale: '1' }],
      { duration: 340, delay: 70, easing: 'ease-out' },
    );
  }

  private glow(button: HTMLElement | null, style: 'in-the-way' | 'hinted' = 'in-the-way'): void {
    clearTimeout(this.glowTimer);
    this.glowing?.classList.remove('in-the-way', 'hinted');
    this.glowing = button;
    if (!button) return;
    button.style.setProperty('--glow-time', `${BLOCKER_SHOWN_MS}ms`);
    void button.offsetWidth; // Lets the glow start over when the same arrow is hit again.
    button.classList.add(style);
    if (style === 'hinted') return;
    this.glowTimer = window.setTimeout(() => this.glow(null), BLOCKER_SHOWN_MS);
  }

  /** Marks the arrow to tap next, until something else happens on the board. */
  hint(id: number, focus: boolean): void {
    const button = this.sprites.get(id)?.button;
    if (!button) return;
    this.glow(button, 'hinted');
    if (focus) button.focus({ preventScroll: true });
  }

  private add(arrow: Arrow): Sprite {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'arrow';
    button.innerHTML = ARROW_SVG;
    place(button, arrow.row, arrow.col);
    button.addEventListener('click', () => this.onTap(arrow.id));
    const sprite: Sprite = { button, svg: button.querySelector('svg')!, angle: arrow.dir * 90 };
    this.sprites.set(arrow.id, sprite);
    this.point(arrow);
    this.root.append(button);
    return sprite;
  }

  private flyIn(arrow: Arrow): void {
    const { button } = this.add(arrow);
    button.animate(
      calm()
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ translate: shift(arrow, exitDistance()) }, { translate: '0 0' }],
      { duration: calm() ? 150 : 300, easing: 'cubic-bezier(.1,.7,.3,1)' },
    );
  }

  private point(arrow: Arrow): void {
    const sprite = this.sprites.get(arrow.id);
    if (!sprite) return;
    const now = ((sprite.angle % 360) + 360) % 360;
    let turn = arrow.dir * 90 - now;
    if (turn > 180) turn -= 360;
    if (turn < -180) turn += 360;
    sprite.angle += turn;
    sprite.svg.style.transform = `rotate(${sprite.angle}deg)`;
    sprite.button.dataset.dir = String(arrow.dir);
    sprite.button.dataset.id = String(arrow.id);
    sprite.button.setAttribute(
      'aria-label',
      `Arrow pointing ${DIRECTION_NAMES[arrow.dir]}, row ${arrow.row + 1}, column ${arrow.col + 1}`,
    );
  }

  private focusNearest(from: Arrow, board: Board): void {
    const distance = (a: Arrow) => Math.abs(a.row - from.row) + Math.abs(a.col - from.col);
    const nearest = [...board.arrows].sort((a, b) => distance(a) - distance(b))[0];
    if (nearest) this.sprites.get(nearest.id)?.button.focus({ preventScroll: true });
  }
}

const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Far enough to be off any screen, whichever way it goes. */
const exitDistance = (): number => Math.max(innerWidth, innerHeight);

function shift(arrow: Arrow, distance: number): string {
  const [row, col] = STEP[arrow.dir];
  return `${col * distance}px ${row * distance}px`;
}

function place(el: HTMLElement, row: number, col: number): void {
  el.style.setProperty('--row', String(row));
  el.style.setProperty('--col', String(col));
}

/** An animation cancelled halfway (undo, new level) counts as finished. */
const finished = (animation: Animation): Promise<unknown> => animation.finished.catch(() => undefined);
