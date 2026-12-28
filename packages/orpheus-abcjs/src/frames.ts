/**
 * A score at one moment in time, as a string.
 *
 * `renderScoreToSvgString` answers "what does this tune look like". Neither it
 * nor anything under it could answer "what does this tune look like at 8400 ms",
 * because the two halves of that answer were kept apart: `renderScore` returns a
 * `visualObj` **and** live nodes but only into an element the caller supplies,
 * while the string form engraves both and then discards the container — taking
 * `visualObj.noteTimings` with it — before it returns.
 *
 * abcjs was never missing the knowledge. `visualObj.setTiming(qpm, 0)` populates
 * `noteTimings`, and each entry carries `milliseconds` beside the very `<g>`
 * nodes that were engraved. Verified under jsdom with abcjs 6.6.4: seven `event`
 * entries at `0/333/667/1000/1333/1667/2000 ms` plus one `end` at `2667` for the
 * spiral glyph, `elements[0][0]` an `SVGGElement` with `isConnected === true`.
 *
 * So this module reads what is already there rather than starting a clock:
 *
 * - **No audio.** `TimingCallbacks` is built only inside the player, only after
 *   `synth.start()`. Nothing here constructs one. A frame is renderable on a
 *   build server with no sound card and no browser.
 * - **No second renderer.** Both functions go through `withScoreExport`, which
 *   is the same document resolution, the same `renderScore`, the same
 *   `responsive: false` default and the same `standalone` / `xmlns` repair that
 *   `renderScoreToSvgString` walks. The v0.1.0 spec exists because one feature
 *   had been written twice; a frame that disagreed with an export about its own
 *   `xmlns` would be that defect, one layer down.
 * - **No invention.** The highlight is applied exactly the way
 *   `@miadi/orpheus-react`'s `useAbcCursor` applies it: flatten `Element[][]`,
 *   `classList.add`. A frame and a live cursor land on the same nodes.
 */

import { clampTempo } from '@miadi/orpheus-core'

import { Ava8AbcjsError } from './errors.js'
import type { AbcjsSource } from './loader.js'
import { finishExport, withScoreExport, type SvgExportOptions } from './render.js'
import type { AbcjsNoteTimingEvent, AbcjsVisualObj } from './types.js'

/**
 * The class written onto the sounding note when the caller names none.
 *
 * This mirrors `defaultCursorClassName` in `@miadi/orpheus-react`'s `useAbcCursor`
 * and is stated here rather than imported: this package does not depend on the
 * react one. The two must stay equal, because the point of them being equal is
 * that a single stylesheet rule — `.ava8-cursor { fill: #e26d5c; }` — dresses
 * both a live cursor in a browser and a frame written to disk by a build step.
 */
const CURSOR_CLASS_NAME = 'ava8-cursor'

/** `renderScoreFrameToSvgString` — everything `renderScoreToSvgString` takes, plus the moment. */
export interface ScoreFrameOptions extends SvgExportOptions {
  /**
   * Millisecond offset into the tune. Mutually exclusive with `noteIndex`.
   *
   * Out of range is **not** an error: before the first note or past the last one
   * you get the score with no cursor on it, because a film's lead-in and tail
   * are legitimate frames of the same tune.
   */
  atMs?: number
  /**
   * Index into the note timeline — position `n` of `scoreTimings()`. Mutually
   * exclusive with `atMs`, and out of range is likewise a cursor-less score.
   */
  noteIndex?: number
  /** Class applied to the sounding note's elements. Default `'ava8-cursor'`. */
  cursorClassName?: string
  /**
   * Tempo in qpm used to compute the timeline. Omit it and the tune's own `Q:`
   * decides, which is abcjs's `setTiming(0, 0)`. A number is clamped by core's
   * `clampTempo`, so a frame and `createPlayer({ tempo })` cannot disagree about
   * what 900 bpm means.
   */
  tempo?: number
}

/** `scoreTimings` — no engraving options, because geometry does not move a note in time. */
export interface ScoreTimingsOptions {
  /** Which tune of a multi-tune ABC, 0-based. Default `0`, as in `renderScoreFrameToSvgString`. */
  tuneIndex?: number
  /** qpm. Omitted means the tune's own `Q:`. Clamped by core's `clampTempo`. */
  tempo?: number
  /** Where abcjs comes from, same as everywhere else in this package. */
  source?: AbcjsSource
  /** The document to engrave in. Falls back to the global one, then to a JSDOM built on demand. */
  document?: Document
}

/** One entry of the tune's timeline. `index` is what `ScoreFrameOptions.noteIndex` addresses. */
export interface ScoreTimingEntry {
  index: number
  startMs: number
  /** How long this entry holds the cursor: the distance to the next onset, or to the end of the tune. */
  durationMs: number
}

/** A timeline entry beside the engraved event it was computed from. */
interface TimedNote {
  entry: ScoreTimingEntry
  event: AbcjsNoteTimingEvent
}

/**
 * The raw `noteTimings`, or a failure that says so.
 *
 * A build with no `setTiming` would otherwise produce a perfectly valid score
 * with the cursor silently absent — a frame that looks like it worked and did
 * not. That is the exact failure this capability was added to end, so every path
 * that cannot produce a timeline throws instead of returning an empty one.
 * An ABC that genuinely holds no notes is a different thing, and does return `[]`.
 */
function timingEventsOf(
  visualObj: AbcjsVisualObj,
  qpm: number | undefined,
): AbcjsNoteTimingEvent[] {
  if (typeof visualObj.setTiming !== 'function') {
    throw new Ava8AbcjsError(
      'This abcjs build has no visualObj.setTiming, so note timings cannot be computed. setTiming arrived in abcjs 6.0 — a `global` or `cdn` source may be older than the version this package pins.',
    )
  }
  // `0` is abcjs's own "use the tune's Q:", which is why the tempo is optional
  // rather than defaulted to a number this package would have invented.
  visualObj.setTiming(qpm ?? 0, 0)
  const timings = visualObj.noteTimings
  if (!Array.isArray(timings)) {
    throw new Ava8AbcjsError(
      'visualObj.setTiming() left noteTimings unpopulated, so there is no moment to render. Returning an uncursored frame here would be a score claiming silence it never had.',
    )
  }
  return timings
}

function isTimed(event: AbcjsNoteTimingEvent | undefined): event is AbcjsNoteTimingEvent {
  return !!event && typeof event.milliseconds === 'number' && Number.isFinite(event.milliseconds)
}

/**
 * Where the tune stops.
 *
 * abcjs closes `noteTimings` with a `type: 'end'` entry carrying no elements —
 * that is the last note's duration, and it is the boundary past which `atMs`
 * carries no cursor. `getTotalTime()` is the fallback for a build that omits the
 * sentinel; the final inter-onset gap is the fallback for one that omits both.
 */
function tuneEndMs(
  events: AbcjsNoteTimingEvent[],
  sounding: AbcjsNoteTimingEvent[],
  visualObj: AbcjsVisualObj,
): number {
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const event = events[i]
    if (event?.type === 'end' && isTimed(event)) return event.milliseconds
  }
  const total = visualObj.getTotalTime?.()
  if (typeof total === 'number' && Number.isFinite(total) && total > 0) return total * 1000

  const last = sounding[sounding.length - 1]
  const previous = sounding[sounding.length - 2]
  if (!last) return 0
  if (previous) return last.milliseconds + (last.milliseconds - previous.milliseconds)
  return last.milliseconds
}

/**
 * The timeline: every sounding moment, in order, each holding the cursor until
 * the next one takes it.
 *
 * Rests are kept. abcjs emits them as timing events with real `elements`
 * (`abcjs-rest`), a cursor in a browser lands on them, and dropping them here
 * would make `noteIndex` address something no other part of this family
 * addresses. The `end` sentinel is not a moment and is used only as the tail
 * boundary.
 */
function timedNotes(visualObj: AbcjsVisualObj | null, qpm: number | undefined): TimedNote[] {
  if (!visualObj) {
    throw new Ava8AbcjsError('abcjs parsed no tune out of this ABC, so it has no timeline.')
  }
  const events = timingEventsOf(visualObj, qpm)
  const sounding = events.filter((event) => isTimed(event) && event.type !== 'end')
  const endMs = tuneEndMs(events, sounding, visualObj)

  return sounding.map((event, index) => {
    const next = sounding[index + 1]
    const nextMs = next ? next.milliseconds : endMs
    return {
      entry: {
        index,
        startMs: event.milliseconds,
        durationMs: Math.max(nextMs - event.milliseconds, 0),
      },
      event,
    }
  })
}

function resolveQpm(tempo: number | undefined): number | undefined {
  return typeof tempo === 'number' ? clampTempo(tempo) : undefined
}

/**
 * Which entry holds the cursor, or `-1` for none.
 *
 * `-1` is a legitimate answer, not a failure: it is the lead-in, the tail, and
 * a `noteIndex` past the end of a short tune. The caller asked for a frame of
 * this tune at this moment, and at that moment nothing is sounding.
 */
function cursorIndex(notes: TimedNote[], opts: ScoreFrameOptions): number {
  if (typeof opts.noteIndex === 'number') {
    const wanted = opts.noteIndex
    return Number.isInteger(wanted) && wanted >= 0 && wanted < notes.length ? wanted : -1
  }

  const atMs = opts.atMs
  if (typeof atMs !== 'number' || !Number.isFinite(atMs)) return -1

  for (const { entry } of notes) {
    // The entries are ordered and contiguous, so the first onset later than
    // `atMs` means `atMs` is before the tune starts.
    if (atMs < entry.startMs) return -1
    if (atMs < entry.startMs + entry.durationMs) return entry.index
  }
  return -1
}

/**
 * Every node of a timing event, flattened out of abcjs's `Element[][]`.
 *
 * Character-for-character the traversal in `@miadi/orpheus-react`'s `useAbcCursor`,
 * on purpose: a frame written to disk and a cursor moving in a browser must
 * highlight the same set of nodes, or the film is not showing the library.
 */
function cursorNodes(elements: Element[][] | undefined): Element[] {
  if (!Array.isArray(elements)) return []
  const flat: Element[] = []
  for (const group of elements) {
    if (!Array.isArray(group)) continue
    for (const node of group) {
      if (node && typeof node.classList === 'object') flat.push(node)
    }
  }
  return flat
}

/**
 * A moment is one moment.
 *
 * `atMs` and `noteIndex` name the same thing two ways, so being handed both is
 * not a preference to resolve — it is a caller who believes something untrue
 * about their own frame sequence, and the frame after it would be wrong too.
 */
function assertOneAnchor(opts: ScoreFrameOptions): void {
  if (opts.atMs === undefined || opts.noteIndex === undefined) return
  throw new Ava8AbcjsError(
    `A frame is one moment: pass atMs or noteIndex, not both (given atMs: ${String(opts.atMs)}, noteIndex: ${String(opts.noteIndex)}).`,
    { cause: { atMs: opts.atMs, noteIndex: opts.noteIndex } },
  )
}

/**
 * The score as a standalone SVG string, with the note sounding at the given
 * moment carrying `cursorClassName`.
 *
 * Everything `renderScoreToSvgString` guarantees still holds — `xmlns`, real
 * `width` / `height`, `responsive` off by default, `standalone` on by default —
 * because it is the same code producing it. Ship no `atMs` and no `noteIndex`
 * and you get exactly `renderScoreToSvgString`'s output: no moment was named, so
 * no note is lit.
 *
 * ```ts
 * const frame = await renderScoreFrameToSvgString(abc, { atMs: 8400 })
 * const first = await renderScoreFrameToSvgString(abc, { noteIndex: 0 })
 * ```
 *
 * No CSS ships with it, exactly as with `useAbcCursor`. One rule of your own:
 * `.ava8-cursor { fill: #e26d5c; stroke: #e26d5c; }`.
 */
export async function renderScoreFrameToSvgString(
  abc: string,
  opts: ScoreFrameOptions = {},
): Promise<string> {
  assertOneAnchor(opts)
  const className = opts.cursorClassName ?? CURSOR_CLASS_NAME
  const anchored = opts.atMs !== undefined || opts.noteIndex !== undefined
  const qpm = resolveQpm(opts.tempo)

  return withScoreExport(abc, opts, (result, view) => {
    if (anchored) {
      const notes = timedNotes(result.visualObj, qpm)
      const lit = notes[cursorIndex(notes, opts)]
      if (lit) {
        for (const node of cursorNodes(lit.event.elements)) node.classList.add(className)
      }
    }
    // Serialised while the nodes are still attached — `withScoreExport` releases
    // the container the moment this returns.
    return finishExport(result.svg, opts, view)
  })
}

/**
 * The engraved tune's note timings, headless — no audio, no browser, no
 * `TimingCallbacks`.
 *
 * ```ts
 * const timeline = await scoreTimings(abc)
 * // [{ index: 0, startMs: 0, durationMs: 333 }, { index: 1, startMs: 333, ... }]
 * ```
 *
 * The tune is engraved to obtain it — abcjs computes these against the elements
 * it drew — but nothing engraved survives the call. What comes back is the
 * arithmetic, which is what a frame loop, a test asserting where the cursor is
 * at 8400 ms, or an aligned click track each need.
 */
export async function scoreTimings(
  abc: string,
  opts: ScoreTimingsOptions = {},
): Promise<ScoreTimingEntry[]> {
  const exportOpts: SvgExportOptions = {}
  if (opts.source !== undefined) exportOpts.source = opts.source
  if (opts.document !== undefined) exportOpts.document = opts.document
  if (opts.tuneIndex !== undefined) exportOpts.tuneIndex = opts.tuneIndex

  const qpm = resolveQpm(opts.tempo)
  return withScoreExport(abc, exportOpts, (result) =>
    timedNotes(result.visualObj, qpm).map((note) => note.entry),
  )
}
