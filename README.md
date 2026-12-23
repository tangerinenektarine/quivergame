# Quiver (working title)

A small puzzle game for phones that runs in a web browser. No account, no server.

**Rules.** Tap an arrow to shoot it off the board in the direction it points. If another
arrow is in its path, it quivers and stays. When an arrow leaves, the arrows directly
beside it (not diagonally) turn a quarter turn clockwise. Clear the board to win.
**Hint** shows a good next arrow, or how far to undo if the board can no longer be cleared.

## Play it

Once GitHub Pages is switched on for this repository, the game is at
<https://tangerinenektarine.github.io/quivergame/>. It works on phones and computers.

Pages serves `docs/index.html`, which is made by `npm run build`. After changing the game,
run the build and commit `docs/` too. To switch Pages on: Settings > Pages > Deploy from a
branch > `main`, `/docs`.

The [playtest guide](PLAYTEST.md) explains how to watch someone try the game.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.18 or newer.

```bash
npm install
npm run dev
```

Open the address it prints. A phone on the same Wi-Fi can use the "Network" address.

| Command | What it does |
| --- | --- |
| `npm run build` | Makes the whole game as one file, `docs/index.html`, which also works offline |
| `npm test` | Checks the rules, saving, and that every level can be cleared |
| `npm run play` | Plays the built game in a phone-sized browser (needs Playwright with Chromium) |
| `npm run design -- 0.2 "##.#/####/.##."` | Suggests a new level for a shape; a lower number is harder |

GitHub runs the tests and the build on every pull request, and fails if a level cannot be cleared
or `docs/` was not rebuilt.

## Where things are

- `src/levels.ts`: the levels, drawn as text, with their names and hints
- `src/logic/`: rules, solver, undo and saving; knows nothing about the screen
- `src/ui/`: drawing, animation and styling
- `src/main.ts`: connects the two

**Changing the twist:** edit `neighbourTurns` in `src/logic/rules.ts` (1 = clockwise,
3 = anticlockwise, 0 = off), then run `npm test` to see which levels need new layouts.
The hint texts in `src/levels.ts` also describe the twist.

## Why no game engine

The game is a grid of buttons that slide and turn. The browser does that smoothly by itself
(HTML, SVG and built-in animations), which keeps the file around 40 kB instead of over 1 MB
with Phaser, sharp on every screen, and usable with a keyboard or screen reader.

The font is Lilita One, under the SIL Open Font License (`src/assets/lilita-one-LICENSE.txt`).
