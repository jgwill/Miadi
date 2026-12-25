/**
 * When each note sounds — the number the transcription already computes.
 *
 * `abcBodyToNotes` does exact duration arithmetic in ticks and then names each
 * count as a midi-writer-js token (`'4'`, `'d8'`, `'T137'`), which is the right
 * answer for a MIDI writer and no answer at all for anything that has to know
 * *when*. This module reads the same ticks through the same parse and states
 * them as milliseconds at a tempo.
 *
 * Nothing here renders, plays or waits: a timeline is a description of a piece,
 * not a clock. It is what lets a caller ask what sounds at 8400 ms without a
 * browser, an audio context, or a callback that has to have fired first.
 */

import { parseAbcHeaders } from './abc.js'
import { WHOLE_NOTE_TICKS, transcribeAbc, type AbcNotesOptions } from './abc-notes.js'
import { ava8Config } from './config.js'
import { clampTempo } from './tempo.js'

/**
 * The tick grid is `src/abc-notes.ts`'s, divided where a quarter note falls —
 * derived rather than restated, so the two can never drift apart.
 */
const QUARTER_NOTE_TICKS = WHOLE_NOTE_TICKS / 4
const MS_PER_MINUTE = 60_000

export interface NoteOnset {
  /** Index into the `NoteSpec[]` that `abcBodyToNotes` returns for the same input. */
  index: number
  startMs: number
  durationMs: number
  /** Sounding pitches; empty for a rest. A chord carries several. */
  pitch: string[]
  rest: boolean
}

export interface NoteTimelineOptions extends AbcNotesOptions {
  /** Quarter-notes per minute. Defaults to the tune's own `Q:`, then `ava8Config.defaults.tempo`. */
  tempo?: number
}

/**
 * Tempo in quarter-notes per minute, in this order: `opts.tempo`, then the
 * tune's own `Q:` as `parseAbcHeaders` reads it, then
 * `ava8Config.defaults.tempo` (84). The result is folded through `clampTempo`,
 * so it is always finite and inside `tempoLimits`.
 *
 * `Q:` is taken best-effort, exactly as the ABC text model reads it: `Q:120`,
 * `Q:1/4=120` and `Q:"Allegro" 1/4=120` all resolve to 120. The beat unit of a
 * `Q:1/8=120` is not interpreted — that header is read as 120 too.
 */
function resolveTempo(abc: string, explicit: number | undefined): number {
  if (explicit !== undefined) return clampTempo(explicit)
  const declared = parseAbcHeaders(abc).tempo
  return clampTempo(declared ?? ava8Config.defaults.tempo)
}

/**
 * Every sound of a tune, with the millisecond it begins and how long it lasts.
 *
 * One entry per event of `abcBodyToNotes(abc, opts)`, in the same order and at
 * the same index — both read the tune through one parse, so `timeline[i]`
 * describes `notes[i]` by construction rather than by coincidence. Rests are
 * entries: a rest occupies time, and a caller asking what is happening inside
 * one deserves that answer rather than a hole.
 *
 * ```js
 * noteTimeline('X:1\nM:4/4\nL:1/4\nQ:120\nK:C\nCDEF|')
 * // [ { index: 0, startMs: 0,    durationMs: 500, pitch: ['C4'], rest: false },
 * //   { index: 1, startMs: 500,  durationMs: 500, pitch: ['D4'], rest: false }, ... ]
 * ```
 *
 * Tempo resolution: `opts.tempo`, then the tune's `Q:`, then
 * `ava8Config.defaults.tempo`, clamped to `tempoLimits`.
 *
 * @throws {TypeError} when `abc` is not a string.
 * @throws {UnsupportedAbcError} naming any construct the transcription refuses.
 * @throws {InvalidNoteError} when a note lands outside MIDI 0..127.
 * @throws {RangeError} if the resolved tempo cannot produce a finite time —
 * reachable only by mutating `ava8Config.defaults.tempo` into a non-number.
 */
export function noteTimeline(abc: string, opts: NoteTimelineOptions = {}): NoteOnset[] {
  // Transcribe first: whatever the parse refuses — UnsupportedAbcError naming
  // the construct, InvalidNoteError, TypeError — is the caller's answer, and
  // nothing here catches it or degrades it into a timeline that omits a sound.
  const events = transcribeAbc(abc, opts)

  const tempo = resolveTempo(abc, opts.tempo)
  const msPerTick = MS_PER_MINUTE / (tempo * QUARTER_NOTE_TICKS)
  if (!Number.isFinite(msPerTick) || msPerTick <= 0) {
    throw new RangeError(
      `noteTimeline resolved a tempo of ${String(tempo)}, which yields no usable millisecond grid`,
    )
  }

  const timeline: NoteOnset[] = []
  // Each onset is computed from the note's *cumulative tick offset*, never by
  // summing the previous `durationMs` values. Ticks are exact integers for
  // every notatable length, so the offset is exact; one multiplication then
  // rounds once. A running sum of milliseconds instead rounds once per note
  // and carries every rounding forward, so the error grows with the piece —
  // and a film that indexes frames by millisecond would put the cursor on the
  // wrong note near the end, precisely where a viewer is still watching.
  let offsetTicks = 0
  for (let index = 0; index < events.length; index++) {
    const event = events[index]
    timeline.push({
      index,
      startMs: offsetTicks * msPerTick,
      durationMs: event.ticks * msPerTick,
      pitch: [...event.pitches],
      rest: event.rest,
    })
    offsetTicks += event.ticks
  }

  return timeline
}

/**
 * Where the piece ends: the last entry's onset plus its own duration, so a
 * final rest counts. `0` for an empty timeline.
 *
 * @throws {TypeError} when `timeline` is not an array.
 */
export function timelineDurationMs(timeline: NoteOnset[]): number {
  if (!Array.isArray(timeline)) {
    throw new TypeError('timelineDurationMs expects a NoteOnset[]')
  }
  if (timeline.length === 0) return 0
  const last = timeline[timeline.length - 1]
  return last.startMs + last.durationMs
}

/**
 * The entry sounding at `ms` — the one whose half-open interval
 * `[startMs, startMs + durationMs)` contains it.
 *
 * `null` before the first onset and at or after the end of the piece. A
 * millisecond that lands inside a rest returns the rest: silence is something
 * the piece is doing, and the caller asked what is happening.
 *
 * @throws {TypeError} when `timeline` is not an array or `ms` is not a finite
 * number — a `NaN` millisecond would otherwise compare false against every
 * interval and read as "the piece is over".
 */
export function noteAtMs(timeline: NoteOnset[], ms: number): NoteOnset | null {
  if (!Array.isArray(timeline)) {
    throw new TypeError('noteAtMs expects a NoteOnset[]')
  }
  if (typeof ms !== 'number' || !Number.isFinite(ms)) {
    throw new TypeError(`noteAtMs expects a finite millisecond value, got ${String(ms)}`)
  }

  // Binary search, not a scan: an animation asks this once per frame — tens of
  // thousands of calls over one timeline — and a linear search makes that cost
  // frames x notes. Onsets are non-decreasing by construction, which is the
  // only precondition a binary search needs.
  let low = 0
  let high = timeline.length - 1
  let candidate = -1
  while (low <= high) {
    const mid = (low + high) >>> 1
    if (timeline[mid].startMs <= ms) {
      // Take the *last* entry that has already begun: a zero-length event
      // shares its onset with the sound that follows it, and the sound is the
      // better answer.
      candidate = mid
      low = mid + 1
    } else {
      high = mid - 1
    }
  }

  if (candidate === -1) return null
  const onset = timeline[candidate]
  return ms < onset.startMs + onset.durationMs ? onset : null
}
