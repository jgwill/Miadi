/** Play a take back through a piano, a little ahead of the clock, so a busy page drops no note. */
import { createPlaying, type PlayedEvent, type PlayedTake, type TimedMidiEvent } from '@miadi/orpheus-core/played-take'
import type { Piano } from './piano.js'

/** A page nobody looks at runs its timers once a second. */
const AHEAD = 1.3
const EVERY_MS = 200
/** The last note rings a little before the end is said. */
const TAIL = 0.4

const asPlayed = (event: TimedMidiEvent): PlayedEvent => event.type === 'noteOn' ? { type: 'noteOn', note: event.note!, velocity: event.velocity ?? 0 }
  : event.type === 'noteOff' ? { type: 'noteOff', note: event.note! } : { type: 'pedal', value: event.value ?? 0 }

export interface Hearing {
  /** Where it is, in milliseconds. */
  at(): number
  stop(): void
}

/** `clock` answers seconds on the piano's own clock. `ended` is called once, when it reached its end or was stopped. */
export function hearTake(take: PlayedTake, piano: Piano, clock: () => number, ended: () => void): Hearing {
  const began = clock() + 0.08, playing = createPlaying()
  let next = 0, over = false
  const timer = setInterval(pump, EVERY_MS)
  function pump() {
    for (; next < take.events.length; next += 1) {
      const event = take.events[next]!, at = began + event.time / 1000
      if (at > clock() + AHEAD) return
      const { start, stop } = playing.take(asPlayed(event))
      for (const note of stop) piano.stop(note, at)
      if (start) piano.start(start.note, start.velocity, at)
    }
    if (clock() > began + take.ms / 1000 + TAIL) finish()
  }
  function finish() {
    if (over) return
    over = true
    clearInterval(timer)
    ended()
  }
  pump()
  return {
    at: () => Math.min(take.ms, Math.max(0, (clock() - began) * 1000)),
    stop() { if (!over) { piano.silence(); finish() } },
  }
}
