export interface Level {
  /** Saved progress refers to this, so keep it when renaming or reordering. */
  readonly id: string;
  readonly name: string;
  readonly hint: string;
  /** ^ > v < are arrows, . is an empty cell. */
  readonly layout: readonly string[];
}

/** After editing, run the tests: they check that every level can be cleared. */
export const LEVELS: readonly Level[] = [
  {
    id: 'first-flight',
    name: 'First flight',
    hint: 'Tap an arrow to shoot it off the board. Clear them all.',
    layout: ['^.>', '...', '.v.'],
  },
  {
    id: 'in-the-way',
    name: 'In the way',
    hint: 'An arrow can’t leave while another is in its path.',
    layout: ['>.v', '.^.', 'v.<'],
  },
  {
    id: 'quarter-turn',
    name: 'Quarter turn',
    hint: 'When an arrow leaves, the ones right beside it turn clockwise.',
    layout: ['>.<', 'v..'],
  },
  {
    id: 'side-step',
    name: 'Side step',
    hint: 'A turn can open a path or close one. Undo is always free.',
    layout: ['>>.', '^><', '..>'],
  },
  {
    id: 'ring',
    name: 'Ring',
    hint: 'Look at the neighbours before you shoot.',
    layout: ['vv^', '^.>', '>v^'],
  },
  {
    id: 'staircase',
    name: 'Staircase',
    hint: 'Diagonal arrows are not neighbours. They don’t turn.',
    layout: ['^v..', 'v<^.', '.<vv', '..^>'],
  },
  {
    id: 'drawbridge',
    name: 'Drawbridge',
    hint: 'Two arrows face to face? Turn one of them.',
    layout: ['v..>', 'v^<>', '>v>>', '^..<'],
  },
  {
    id: 'snowflake',
    name: 'Snowflake',
    hint: 'Which arrow would be hardest to free at the end?',
    layout: ['..v..', '.^^>.', '<^.<<', '.vvv.', '..v..'],
  },
  {
    id: 'four-towers',
    name: 'Four towers',
    hint: 'Each tower turns only itself, but they block each other.',
    layout: ['<>.^^', '^<.<^', '.....', 'v>.^>', 'v^.><'],
  },
  {
    id: 'hourglass',
    name: 'Hourglass',
    hint: 'The last one. Take your time.',
    layout: ['>^>v^', '.vv^.', '..v..', '.<v^.', '<^<^<'],
  },
];
