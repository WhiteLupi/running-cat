import { INK, drawer, scene } from './pixels'
import type { Grid } from './pixels'
import { WALK } from './types'
import type { Animal } from './types'

const { draw, blink } = drawer({ X: INK }, grid => grid.map(row => row.replace(/o/g, 'X')), 2)

const RUN = [
  [
    '...................XXX....XXX',
    '...................XXXXXXXXXX',
    '..XX...............XXoXXXXoXX',
    '...XX....XXXXXXXXXXXXXXXXXXXX',
    '.....XXXXXXXXXXXXXXXXXXXXXXX',
    '........XXXXXXXXXXXXXXXXXXXX',
    '........XXXXXXXXXXXXXXXXXXXX',
    '........XX..XX........XX..XX',
    '.......XX....XX......XX....XX',
  ],
  [
    '...................XXX....XXX',
    '...................XXXXXXXXXX',
    '...................XXoXXXXoXX',
    'XXXXXX...XXXXXXXXXXXXXXXXXXXX',
    '......XXXXXXXXXXXXXXXXXXXXXX',
    '........XXXXXXXXXXXXXXXXXXXX',
    '........XXXXXXXXXXXXXXXXXXXX',
    '.........XX..XX........XX..XX',
    '.........XX..XX........XX..XX',
  ],
]
const MOUSE = ['........XXXXX', '.......XXXXXXXX']
const TAILS = ['~~~', '-~~']
const CHASE = RUN.map((run, step) => draw(scene({ grid: run, x: 0 }, { grid: MOUSE, x: 42 }), { row: 5, col: 21, text: TAILS[step]! }))

const LOAF_TOP = [
  '.......................XXX....XXX',
  '.......................XXXXXXXXXX',
  '.....XXXXXXXXXXXXXXXXX.XXoXXXXoXX',
  '...XXXXXXXXXXXXXXXXXXXXXXXXXXXXXX',
]
const LOAF: Grid[] = [
  [...LOAF_TOP, '...XXXXXXXXXXXXXXXXXXXXXXXXXXXXXX', 'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX', ''],
  [...LOAF_TOP, '.X.XXXXXXXXXXXXXXXXXXXXXXXXXXXXXX', '.XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX', ''],
]
// The laptop's keyboard sits just below the floor line, nearer the viewer; the paw taps it.
const LID = ['', '', '............XXXXXXXXXXXXXX', '............X............X']
const AT_LAPTOP = LOAF_TOP.map((row, i) => row + LID[i])
const LAPTOP: Grid[] = [
  [
    ...AT_LAPTOP,
    '...XXXXXXXXXXXXXXXXXXXXXXXXXXXXXX............X............X',
    'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX...XXXXXXXXXXXXXX',
    '....................................XXXXXXXXXXXXXXXXXXXXXXXXX',
  ],
  [
    ...AT_LAPTOP,
    '...XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX...X............X',
    'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX............XXXXXXXXXXXXXX',
    '....................................XXXXXXXXXXXXXXXXXXXXXXXXX',
  ],
]
const SCREENS = ['▓▒▓▓▒▓', '▓▓▒▓▓▒']
// A loaf with a fan of question marks over its head, popping up left, top, right.
const FAN = [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 1, 1], [0, 0, 0]] as const
const THINK = FAN.map(([left, top, right]) =>
  draw(
    scene({ grid: LOAF[0]!, x: 0 }),
    ...[
      { on: top, row: 0, col: 14 },
      { on: left, row: 1, col: 10 },
      { on: right, row: 1, col: 18 },
    ].flatMap(({ on, row, col }) => (on ? [{ row, col, text: '?' }] : [])),
  ),
)

export const cat: Animal = {
  name: 'cat',
  blurb: 'chases a mouse, ponders, types on a tiny laptop, loafs',
  poses: {
    respond: { frames: CHASE, every: 1, steps: WALK },
    think: { frames: THINK, every: 5 },
    wait: { frames: LOAF.map(g => draw(g)), every: 4 },
    tool: [
      { frames: CHASE, every: 1, steps: WALK },
      { frames: LAPTOP.map((g, i) => draw(g, { row: 2, col: 23, text: SCREENS[i]! })), every: 2 },
    ],
  },
  blink,
}
