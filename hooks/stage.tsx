import type { ClientModule, RenderPropsOf } from 'claude-code'
import { FRAME_MS, HEIGHT, animalNamed, widthOfAnimal } from './animals'
import { FLY_EATEN } from './animals/props'
import type { Animal, Clip, Frame, Row } from './animals/types'

type Mode = RenderPropsOf['Spinner']['mode']
type Mood = keyof Animal['poses']
// `fly`: the session's fly is still about; a stage drawn before there was a fly has none
// and takes it as still about.
type Props = { mode: Mode; word: string; animal: string; fly?: boolean }
type Memory = { mood: Mood; since: number; x: number; jumpUntil: number }
type State = { tick: number; props: Props; memory: Memory }

const HOLD_TICKS = Math.round(3000 / FRAME_MS)
const JUMP_TICKS = 4
const BLINK_TICKS = Math.round(3500 / FRAME_MS)

const MOOD_OF: Record<Mode, Mood> = {
  thinking: 'think',
  responding: 'respond',
  'tool-use': 'tool',
  'tool-input': 'tool',
  requesting: 'wait',
}

// A spinner mode we don't know yet? The animal just runs, same as when answering.
const moodOf = (mode: Mode): Mood => MOOD_OF[mode] ?? 'respond'

function at<T>(list: readonly T[], i: number): T {
  return list[i % list.length] as T
}

// Every pose stands on the bottom row; spare rows go on top.
const ground = (rows: Frame): Row[] => [...Array<Row>(Math.max(0, HEIGHT - rows.length)).fill([]), ...rows]

// A number that looks random but is the same for the same `n` on every redraw.
const scramble = (n: number, salt: number) => ((n + salt) * 2654435761) >>> 0

// A clip and the tick it started on, so it always plays from its first frame.
type Playing = { clip: Clip; from: number }

// The frame, and the step, of what's playing at `tick`.
const indexAt = ({ clip, from }: Playing, tick: number) => Math.floor((tick - from) / clip.every)

// The drama under way at `tick`, if any. Within each period it starts at its own
// spot and picks its own clip, so it never feels on a timer.
const dramaAt = (animal: Animal, tick: number): Playing | undefined => {
  if (!animal.drama) return undefined
  const { clips, period, ticks } = animal.drama
  const cycle = Math.floor(tick / period)
  const start = scramble(cycle, 1) % Math.max(1, period - ticks)
  const t = tick % period
  return t >= start && t < start + ticks ? { clip: at(clips, scramble(cycle, 2) >>> 8), from: tick - t + start } : undefined
}

// What the animal plays: a drama, else the mood's clip; a tool call steps
// through its phases every HOLD_TICKS.
const playingAt = (animal: Animal, m: Memory, tick: number): Playing => {
  const drama = dramaAt(animal, tick)
  if (drama) return drama
  if (m.mood === 'tool') {
    const phase = Math.floor((tick - m.since) / HOLD_TICKS)
    return { clip: at(animal.poses.tool, phase), from: m.since + phase * HOLD_TICKS }
  }
  return { clip: animal.poses[m.mood], from: m.since }
}

// Once the fly is gone, a clip with a version for that plays it in its place.
const withoutFly = (playing: Playing, fly: boolean | undefined): Playing => {
  const { flyless } = playing.clip
  return fly === false && flyless ? { ...playing, clip: flyless } : playing
}

const initial = (props: Props): State => ({
  tick: 0,
  props,
  memory: { mood: moodOf(props.mode), since: 0, x: 0, jumpUntil: 0 },
})

// One frame forward: the mood follows the mode (held at least HOLD_TICKS), the animal
// runs. `eats`: the frame now up is the one the fly goes down at.
const advance = (s: State, columns: number): { next: State; eats: boolean } => {
  const tick = s.tick + 1
  const animal = animalNamed(s.props.animal)
  const { x, jumpUntil } = s.memory
  let { mood, since } = s.memory
  const wanted = moodOf(s.props.mode)
  if (wanted !== mood && tick - since >= HOLD_TICKS) {
    mood = wanted
    since = tick
  }
  const playing = withoutFly(playingAt(animal, { mood, since, x, jumpUntil }, tick), s.props.fly)
  const index = indexAt(playing, tick)
  const { steps, eats, frames } = playing.clip
  const step = steps ? at(steps, index) : 0
  const track = Math.max(1, columns - widthOfAnimal(animal))
  const nextX = step ? (x + step) % track : Math.min(x, track - 1)
  return {
    next: { ...s, tick, memory: { mood, since, x: nextX, jumpUntil } },
    eats: s.props.fly !== false && eats !== undefined && at(frames, index) === frames[eats],
  }
}

const Stage: ClientModule<Props, State> = (props, surface) => {
  let s = surface.state
  if (s === undefined) {
    s = initial(props)
    surface.setState(s)
    surface.every(FRAME_MS, () => {
      if (!surface.state) return
      const { next, eats } = advance(surface.state, surface.columns)
      surface.setState(next)
      // The hooks module keeps the fly for the session; tell it it's gone.
      if (eats) surface.post(FLY_EATEN)
    })
  } else if ((['mode', 'word', 'animal', 'fly'] as const).some(key => props[key] !== s.props[key])) {
    const jumpUntil = props.word !== s.props.word ? s.tick + JUMP_TICKS : s.memory.jumpUntil
    s = { ...s, props, memory: { ...s.memory, jumpUntil } }
    surface.setState(s)
  }

  const { tick, memory } = s
  const animal = animalNamed(s.props.animal)
  const playing = withoutFly(playingAt(animal, memory, tick), s.props.fly)
  let frame = at(playing.clip.frames, indexAt(playing, tick))
  if (tick % BLINK_TICKS === BLINK_TICKS - 1) frame = animal.blink(frame)
  let rows = ground(frame)
  if (tick < memory.jumpUntil) rows = [...rows.slice(1), []]

  const pad = ' '.repeat(memory.x)
  const { Box, Text } = surface.elements

  return (
    <Box flexDirection="column">
      {rows.map((row, i) => (
        <Text key={String(i)} wrap="truncate">
          {pad}
          {row.map((span, j) => (
            <Text key={String(j)} color={span.color} backgroundColor={span.bg} inverse={span.inverse}>{span.text}</Text>
          ))}
        </Text>
      ))}
    </Box>
  )
}

export default Stage
