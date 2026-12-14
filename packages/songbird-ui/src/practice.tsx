/**
 * Songbird's tuner and what a session of singing says, from gmtermux's
 * Songbird page (`web/pixel/views/songbird.js`, #50): the signal bar, the note
 * heard with its frequency and how far it sits from the note (flat to sharp),
 * the trail of notes that held, the probable key, the distribution of the
 * notes over the twelve pitch classes, and how many notes, how long, which
 * note most.
 *
 * `usePitchSession` listens to a microphone stream through `@miadi/songbird`
 * `listenToPitch` (`onRead`). Unlike `useLivePitch`, what it heard stays when
 * the stream is taken away, and a new stream adds to it, as the page kept its
 * readings until Clear. `clear()` forgets them.
 *
 * One reading the page did not give: `quiet`. When a voice is heard but the
 * loudest read of the last two seconds stays under the gate a saved take is
 * read with (RMS 0.01), the take loses notes. A hum from an iPhone held away
 * from the singer did (ava005, 2026-12-14 13:44, one note of 28). The tuner
 * says so while the singer can still come closer.
 */

import { useCallback, useEffect, useRef, useState } from "react"
import { NOTE_NAMES, keyOf, listenToPitch, type KeyReading, type LiveNote, type LiveRead, type PitchListenerOptions } from "@miadi/songbird"
import { clockOf } from "./take-card.js"

export interface UsePitchSessionOptions extends Omit<PitchListenerOptions, "onRead"> {
  /** How many notes the trail keeps. Default 20, as the page kept. */
  keep?: number
  /** Milliseconds of reads `peak` and `quiet` look back over. Default 2000. */
  quietWindowMs?: number
  /** The level a take needs to keep its notes. Default 0.01, the analysis gate. */
  quietBelow?: number
  /** The clock, for a test. Default `Date.now`. */
  now?: () => number
}

export interface PitchSession {
  /** A stream is being listened to. */
  listening: boolean
  /** The last read's root mean square, 0 to 1, to the signal bar's resolution (0.002). */
  level: number
  /** The loudest read of the last `quietWindowMs`. */
  peak: number
  /** A voice was heard in that window and its loudest read stayed under `quietBelow`. */
  quiet: boolean
  /** The last pitch heard; it stays on the tuner until another is heard or the session is cleared. */
  current: LiveNote | null
  /** The notes that held, oldest first, at most `keep`. */
  trail: LiveNote[]
  /** How many notes held since the session began or was cleared. */
  joined: number
  /** Reads per pitch class while a note held, C first. */
  histogram: number[]
  /** The probable key of that histogram, read every third held read; null under five reads. */
  key: KeyReading | null
  /** Whole seconds listened since the session began or was cleared. */
  seconds: number
  /** Forget what was heard. */
  clear(): void
}

interface State {
  level: number
  peak: number
  quiet: boolean
  current: LiveNote | null
  trail: LiveNote[]
  joined: number
  histogram: number[]
  key: KeyReading | null
  seconds: number
}

const EMPTY: State = { level: 0, peak: 0, quiet: false, current: null, trail: [], joined: 0, histogram: new Array(12).fill(0), key: null, seconds: 0 }

/** The readings of `stream` and of the streams before it, until `clear()`. */
export function usePitchSession(stream: MediaStream | null | undefined, options: UsePitchSessionOptions = {}): PitchSession {
  const [state, setState] = useState<State>(EMPTY)
  const keep = Math.max(1, options.keep ?? 20)
  const quietWindowMs = options.quietWindowMs ?? 2000
  const quietBelow = options.quietBelow ?? 0.01
  const now = options.now ?? Date.now
  const { intervalMs, windowSize, reads, minRms, minHz, maxHz, voicedRms, createAudioContext } = options
  // What the reads add to, kept out of React so a read never waits on a render.
  const tally = useRef({ held: 0, listenedMs: 0, recent: [] as { at: number; rms: number; voiced: boolean }[] })

  useEffect(() => {
    setState((previous) => ({ ...previous, level: 0, peak: 0, quiet: false }))
    if (!stream) return
    const began = now()
    const listener = listenToPitch(stream, () => undefined, {
      intervalMs,
      windowSize,
      reads,
      minRms,
      minHz,
      maxHz,
      voicedRms,
      createAudioContext,
      onRead: (read: LiveRead) => {
        const at = now()
        const t = tally.current
        t.recent.push({ at, rms: read.rms, voiced: Boolean(read.voiced) })
        while (t.recent.length && t.recent[0]!.at < at - quietWindowMs) t.recent.shift()
        const peak = Math.round(t.recent.reduce((loudest, r) => Math.max(loudest, r.rms), 0) * 1e4) / 1e4
        const quiet = t.recent.some((r) => r.voiced) && peak < quietBelow
        // At the bar's resolution and in whole seconds, so a silent room renders nothing new.
        const level = Math.round(read.rms * 500) / 500
        const seconds = Math.floor((t.listenedMs + at - began) / 1000)
        // Counted here, not in the updater, which React may run twice.
        if (read.holding) t.held += 1
        const readKey = Boolean(read.holding) && t.held % 3 === 0
        setState((previous) => {
          const same = !read.voiced && !read.joined && !read.holding && previous.level === level && previous.peak === peak && previous.quiet === quiet && previous.seconds === seconds
          if (same) return previous
          const next: State = { ...previous, level, peak, quiet, seconds }
          if (read.voiced) next.current = read.voiced
          if (read.joined) {
            next.trail = [...previous.trail, read.joined].slice(-keep)
            next.joined = previous.joined + 1
          }
          if (read.holding) {
            const histogram = previous.histogram.slice()
            histogram[((read.holding.midi % 12) + 12) % 12]! += 1
            next.histogram = histogram
            if (readKey) next.key = keyOf(histogram) ?? previous.key
          }
          return next
        })
      },
    })
    return () => {
      listener?.stop()
      tally.current.listenedMs += now() - began
      tally.current.recent = []
    }
    // A new listener for a new stream or new numbers; `createAudioContext` and `now` are read once per stream.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stream, keep, quietWindowMs, quietBelow, intervalMs, windowSize, reads, minRms, minHz, maxHz, voicedRms])

  const clear = useCallback(() => {
    tally.current = { held: 0, listenedMs: 0, recent: [] }
    setState(EMPTY)
  }, [])

  return { listening: Boolean(stream), ...state, clear }
}

/** How a tuner places a note's cents on its bar: 5 to 95 percent, the center at 50. */
export function centsPosition(cents: number): number {
  return Math.max(5, Math.min(95, 50 + (cents / 50) * 45))
}

/** The signal bar's width in percent, as the page drew it: RMS × 500, at most 100. */
export function levelPercent(rms: number): number {
  return Math.min(100, Math.round(Math.max(0, rms) * 500))
}

/** RMS as decibels of full scale, rounded; -Infinity for silence. */
export function dbfsOf(rms: number): number {
  return rms > 0 ? Math.round(20 * Math.log10(rms)) : -Infinity
}

export interface PitchTunerProps {
  session: Pick<PitchSession, "listening" | "level" | "peak" | "quiet" | "current">
  /** A note within this many cents is in tune. Default 5, as the page's tuner. */
  inTuneCents?: number
  /** Seconds of the take being recorded; the state line then says Recording. */
  recording?: number | null
  /** The level a take needs, marked on the signal bar and named in the quiet warning. Default 0.01. */
  gate?: number
}

/** What the microphone is doing, as a dot and words: recording, listening, or off. */
export function tunerState(listening: boolean, recording?: number | null): { state: "recording" | "listening" | "off"; words: string } {
  if (listening && recording !== undefined && recording !== null) return { state: "recording", words: `Recording ${clockOf(recording)}` }
  if (listening) return { state: "listening", words: "Listening" }
  return { state: "off", words: "Microphone off" }
}

/** The state line, the signal bar with the take's gate marked, the note heard, its frequency, the flat-to-sharp bar, and the quiet warning. */
export function PitchTuner({ session, inTuneCents = 5, recording, gate = 0.01 }: PitchTunerProps) {
  const { listening, level, peak, quiet, current } = session
  const width = levelPercent(level)
  const band = width > 80 ? "high" : width > 40 ? "mid" : "low"
  const inTune = current ? Math.abs(current.cents) <= inTuneCents : false
  const { state, words } = tunerState(listening, recording)
  // A reading left from before the microphone closed is shown dim, so it is never taken for a live one.
  const live = Boolean(listening && current)
  return (
    <div className={`sbpt sbpt-is-${state}`} data-songbird-tuner data-state={state}>
      <div className="sbpt-state">
        <span className="sbpt-dot" aria-hidden="true" />
        <span>{words}</span>
      </div>
      <div className="sbpt-signal" role="meter" aria-label="Microphone level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={width}>
        <div className={`sbpt-level sbpt-${band}`} style={{ width: `${width}%` }} />
        <div className="sbpt-gate" style={{ left: `${levelPercent(gate)}%` }} title={`A take needs ${dbfsOf(gate)} dBFS`} />
      </div>
      <div className={live ? "sbpt-note sbpt-heard" : "sbpt-note"}>{current ? current.name : "—"}</div>
      <div className="sbpt-hz">{current ? `${current.hz.toFixed(1)} Hz` : " "}</div>
      <div className="sbpt-cents" role="img" aria-label={current ? `${current.name}, ${current.cents >= 0 ? "+" : ""}${current.cents} cents` : "no note"}>
        <div className="sbpt-center" />
        <div className={live ? (inTune ? "sbpt-indicator sbpt-in" : "sbpt-indicator sbpt-off") : "sbpt-indicator"} style={{ left: `${current ? centsPosition(current.cents) : 50}%` }} />
      </div>
      <div className="sbpt-cents-labels" aria-hidden="true">
        <span>♭ flat</span>
        <span>♯ sharp</span>
      </div>
      {/* One line, always in place, so nothing under the tuner moves when the warning comes and goes. */}
      <div className="sbpt-quiet-slot">
        {quiet ? (
          <div className="sbpt-quiet" data-songbird-quiet aria-hidden="true">
            {"\u26A0\uFE0E"} Too quiet: {dbfsOf(peak)} dBFS · come closer
          </div>
        ) : (
          <div className="sbpt-loudness" aria-hidden="true">
            {listening && peak > 0 ? `Loudest ${dbfsOf(peak)} dBFS · a take needs ${dbfsOf(gate)}` : `A take needs ${dbfsOf(gate)} dBFS`}
          </div>
        )}
        {/* Mounted before its words, so a screen reader announces the warning when it arrives, and only the warning. */}
        <span className="sbpt-sr" role="status">
          {quiet ? `Too quiet: the loudest sound is ${dbfsOf(peak)} dBFS, and a take needs ${dbfsOf(gate)}. Come closer to the microphone.` : ""}
        </span>
      </div>
    </div>
  )
}

/** The notes that held, oldest first, the newest marked. */
export function NoteTrail({ notes, empty = "Practice or capture to see the notes.", live = true }: { notes: readonly Pick<LiveNote, "name">[]; empty?: string; live?: boolean }) {
  // The newest note is marked only while the microphone is open, so a trail left over never looks live.
  const last = live ? notes.length - 1 : -1
  return (
    <div className="sbps-panel" data-songbird-trail>
      <div className="sbps-label">Note trail</div>
      <div className="sbps-trail">
        {notes.length === 0 ? (
          <span className="sbps-empty">{empty}</span>
        ) : (
          notes.map((note, i) => (
            <span key={`${i}-${note.name}`}>
              {i > 0 ? <span className="sbps-arrow" aria-hidden="true">▸</span> : null}
              <span className={i === last ? "sbps-note sbps-newest" : "sbps-note"}>{note.name}</span>
            </span>
          ))
        )}
      </div>
    </div>
  )
}

/** The probable key and how sure it is. */
export function KeyPanel({ reading }: { reading: KeyReading | null }) {
  return (
    <div className="sbps-panel sbps-key" data-songbird-key>
      <div className="sbps-label">Probable key</div>
      <div className="sbps-key-name">{reading ? reading.key : "—"}</div>
      <div className="sbps-dim">{reading ? `${reading.confidence}% confidence` : " "}</div>
    </div>
  )
}

/** Twelve bars, C to B, each as tall as the reads of its pitch class; the pitch class heard now is marked. */
export function NoteHistogram({ histogram, active }: { histogram: readonly number[]; active?: number | null }) {
  const most = Math.max(1, ...histogram)
  return (
    <div className="sbps-panel" data-songbird-histogram>
      <div className="sbps-label">Note distribution</div>
      <div className="sbps-bars" role="img" aria-label={NOTE_NAMES.map((name, i) => `${name} ${histogram[i] ?? 0}`).join(", ")}>
        {NOTE_NAMES.map((name, i) => {
          const count = histogram[i] ?? 0
          const height = count > 0 ? Math.max(4, (count / most) * 60) : 2
          const on = active === i
          return (
            <div key={name} className="sbps-col">
              <div className={on ? "sbps-bar sbps-on" : "sbps-bar"} style={{ height }} />
              <div className={on ? "sbps-bar-label sbps-on" : "sbps-bar-label"}>{name}</div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Notes, duration, the note sung most. */
export function PitchStats({ joined, seconds, histogram }: { joined: number; seconds: number; histogram: readonly number[] }) {
  const most = Math.max(...histogram)
  const top = most > 0 ? NOTE_NAMES[histogram.indexOf(most)] : "—"
  return (
    <div className="sbps-stats" data-songbird-stats>
      <div className="sbps-stat">
        <div className="sbps-value">{joined}</div>
        <div className="sbps-label">Notes</div>
      </div>
      <div className="sbps-stat">
        <div className="sbps-value">{clockOf(seconds)}</div>
        <div className="sbps-label">Duration</div>
      </div>
      <div className="sbps-stat">
        <div className="sbps-value">{top}</div>
        <div className="sbps-label">Top note</div>
      </div>
    </div>
  )
}

export interface SongbirdPracticeProps {
  session: PitchSession
  /** Words for the trail before anything was heard. */
  empty?: string
  /** Seconds of the take being recorded, while one is; the tuner's state line says Recording. */
  recording?: number | null
}

/** The whole session as the page showed it: the tuner, the trail, the key, the distribution and the numbers. */
export function SongbirdPractice({ session, empty, recording }: SongbirdPracticeProps) {
  const active = session.listening && session.current ? ((session.current.midi % 12) + 12) % 12 : null
  return (
    <div className="sbps" data-songbird-practice>
      <PitchTuner session={session} recording={recording} />
      <NoteTrail notes={session.trail} empty={empty} live={session.listening} />
      <div className="sbps-row">
        <KeyPanel reading={session.key} />
        <NoteHistogram histogram={session.histogram} active={active} />
      </div>
      <PitchStats joined={session.joined} seconds={session.seconds} histogram={session.histogram} />
    </div>
  )
}
