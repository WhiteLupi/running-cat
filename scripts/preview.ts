import { ANIMALS, FRAME_MS, HEIGHT } from '../hooks/animals'
import type { Animal, Clip, Frame, Span } from '../hooks/animals/types'

const HOLD_MS = 3000
const BLINK_TICKS = Math.round(3500 / FRAME_MS)

const truecolor = /truecolor|24bit/.test(process.env.COLORTERM ?? '')

const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]

const sgr = (hex: string, layer: 38 | 48) => {
  const [r, g, b] = rgb(hex)
  if (truecolor) return `${layer};2;${r};${g};${b}`
  const step = (v: number) => Math.round((v / 255) * 5)
  return `${layer};5;${16 + 36 * step(r) + 6 * step(g) + step(b)}`
}

const ansi = ({ text, color, bg, inverse }: Span) => {
  const codes = [color && sgr(color, 38), bg && sgr(bg, 48), inverse && '7'].filter(Boolean)
  return codes.length ? `\x1b[${codes.join(';')}m${text}\x1b[0m` : text
}

const render = (frame: Frame) => {
  const rows = [...Array<Frame[number]>(Math.max(0, HEIGHT - frame.length)).fill([]), ...frame]
  return rows.map(row => `\x1b[2K${row.map(ansi).join('')}`).join('\n')
}

const reel = (animal: Animal): [string, Clip][] => {
  const { respond, think, wait, tool } = animal.poses
  return [
    ['respond', respond],
    ['think', think],
    ['wait', wait],
    ...tool.map((clip, i): [string, Clip] => [`tool ${i + 1}`, clip]),
    ...(animal.drama?.clips ?? []).map((clip, i): [string, Clip] => [`drama ${i + 1}`, clip]),
  ]
}

const name = process.argv[2] ?? ''
const animal = ANIMALS.find(a => a.name === name)
if (!animal) {
  console.error(`Usage: npx tsx scripts/preview.ts <${ANIMALS.map(a => a.name).join('|')}>`)
  process.exit(1)
}

process.stdout.write('\x1b[?25l')
process.on('SIGINT', () => {
  process.stdout.write('\x1b[?25h\n')
  process.exit(0)
})

const clips = reel(animal)
let tick = 0
let first = true
setInterval(() => {
  const at = Math.floor((tick * FRAME_MS) / HOLD_MS) % clips.length
  const [label, clip] = clips[at]!
  let frame = clip.frames[Math.floor(tick / clip.every) % clip.frames.length]!
  if (tick % BLINK_TICKS === BLINK_TICKS - 1) frame = animal.blink(frame)
  if (!first) process.stdout.write(`\x1b[${HEIGHT + 1}A\r`)
  first = false
  process.stdout.write(`${render(frame)}\n\x1b[2K\x1b[2m${animal.name} · ${label} · Ctrl+C to stop\x1b[0m\n`)
  tick++
}, FRAME_MS)
