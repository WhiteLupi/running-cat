import { HEIGHT } from './types'
import type { Frame, Row, Span } from './types'

// A pixel grid: one string per pixel row, one letter per pixel, any letter
// missing from the palette (`.`, space) left empty.
export type Grid = readonly string[]

// Letter to color.
export type Palette = Readonly<Record<string, string>>

export const INK = 'ink'

export const QUADRANTS = ' ▗▖▄▝▐▞▟▘▚▌▙▀▜▛█'

const tint = (color: string) => (color === INK ? {} : { color })

const cell = ([tl, tr, bl, br]: readonly (string | undefined)[]): Span => {
  if (tl && tl === tr) {
    const bits = (bl === tl ? 0 : 2) | (br === tl ? 0 : 1)
    const under = bits & 2 ? bl : bits ? br : undefined
    return under ? { text: QUADRANTS[bits]!, color: under, bg: tl } : { text: QUADRANTS[bits]!, ...tint(tl), inverse: true }
  }
  const color = [tl, tr, bl, br].find(Boolean)
  if (!color) return { text: ' ' }
  const bits = [tl, tr, bl, br].reduce((n, p, i) => (p ? n | (8 >> i) : n), 0)
  return { text: QUADRANTS[bits]!, ...tint(color) }
}

const blank = (span: Span) => !span.color && !span.bg && !span.inverse && !span.text.trim()

const merge = (cells: readonly Span[]): Row => {
  const spans: Span[] = []
  for (const c of cells) {
    const last = spans.at(-1)
    if (last && last.color === c.color && last.bg === c.bg && last.inverse === c.inverse) last.text += c.text
    else spans.push({ ...c })
  }
  if (spans.length && blank(spans.at(-1)!)) spans.pop()
  return spans
}

// Puts `right` beside `left`, both standing on the bottom row.
export const beside = (left: Grid, right: Grid, gap = 0): Grid => {
  const height = Math.max(left.length, right.length)
  const lift = (g: Grid) => [...Array<string>(height - g.length).fill(''), ...g]
  const l = lift(left)
  const r = lift(right)
  const width = Math.max(...l.map(row => row.length))
  return l.map((row, i) => row.padEnd(width + gap, '.') + r[i])
}

// Grids laid on one stage-high canvas: each at column `x`, `lift` pixels off the
// floor (below it when negative, cut off there), later ones drawn over earlier ones.
export type Placed = { grid: Grid; x: number; lift?: number }
export const scene = (...placed: Placed[]): Grid => {
  const height = HEIGHT * 2
  const width = Math.max(...placed.map(p => p.x + Math.max(...p.grid.map(row => row.length))))
  const rows = Array.from({ length: height }, () => [...'.'.repeat(width)])
  for (const { grid, x, lift = 0 } of placed)
    grid.forEach((row, i) => {
      const line = rows[height - lift - grid.length + i]
      if (!line) return
      for (let j = 0; j < row.length; j++) if (row[j] !== '.') line[x + j] = row[j]!
    })
  return rows.map(row => row.join(''))
}

export const widthOf = (row: Row) => row.reduce((n, s) => n + s.text.length, 0)

// Text written into a frame: on row `row`, from column `col`.
export type Caption = { row: number; col: number; text: string }

const paint = (grid: Grid, palette: Palette, across: 1 | 2, captions: readonly Caption[]): Frame => {
  const lines = grid.length % 2 ? ['', ...grid] : grid
  const width = Math.ceil(Math.max(0, ...lines.map(line => line.length)) / across)
  const rows: Span[][] = []
  for (let y = 0; y < lines.length; y += 2) {
    const at = (dy: number, x: number) => palette[lines[y + dy]![x] ?? '.']
    rows.push(
      Array.from({ length: width }, (_, c) => {
        const [l, r] = [c * across, c * across + across - 1]
        return cell([at(0, l), at(0, r), at(1, l), at(1, r)])
      }),
    )
  }
  for (const { row, col, text } of captions) {
    const cells = rows[row]
    if (!cells) continue
    while (cells.length < col) cells.push({ text: ' ' })
    ;[...text].forEach((ch, i) => (cells[col + i] = { text: ch }))
  }
  return rows.map(merge)
}

// Paints grids in `palette`, `across` pixels to a column; each frame keeps a twin
// painted through `shut`, which `blink` hands back for the frame itself.
export const drawer = (
  palette: Palette,
  shut: (grid: Grid) => Grid,
  across: 1 | 2 = 1,
): { draw: (grid: Grid, ...captions: Caption[]) => Frame; blink: (frame: Frame) => Frame } => {
  const twins = new Map<Frame, Frame>()
  const draw = (grid: Grid, ...captions: Caption[]): Frame => {
    const open = paint(grid, palette, across, captions)
    twins.set(open, paint(shut(grid), palette, across, captions))
    return open
  }
  return { draw, blink: (frame: Frame) => twins.get(frame) ?? frame }
}
