/**
 * The live lane while a phrase is sung: a REC mark, the last notes that held
 * (the newest brightest), and the time sung so far. From gmtermux's composition
 * page (`sb-live`, #54).
 *
 * `useLivePitch` listens to the microphone stream through `@miadi/songbird`
 * `listenToPitch` while the stream is given, and forgets the notes when it is
 * taken away. `LiveNoteLane` only draws.
 */

import { useEffect, useState } from "react"
import { listenToPitch, type LiveNote, type PitchListenerOptions } from "@miadi/songbird"
import { clockOf } from "./take-card.js"

export interface UseLivePitchOptions extends PitchListenerOptions {
  /** How many notes the lane keeps. Default 6. */
  keep?: number
}

/** The notes heard on `stream`, oldest first, at most `keep`. Empty while the stream is null. */
export function useLivePitch(stream: MediaStream | null | undefined, options: UseLivePitchOptions = {}): LiveNote[] {
  const [notes, setNotes] = useState<LiveNote[]>([])
  const keep = Math.max(1, options.keep ?? 6)
  const { intervalMs, windowSize, reads, minRms, minHz, maxHz, createAudioContext } = options
  useEffect(() => {
    setNotes([])
    if (!stream) return
    const listener = listenToPitch(stream, (note) => setNotes((previous) => [...previous, note].slice(-keep)), {
      intervalMs,
      windowSize,
      reads,
      minRms,
      minHz,
      maxHz,
      createAudioContext,
    })
    return () => listener?.stop()
    // A new listener for a new stream or new numbers; `createAudioContext` is read once per stream.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stream, keep, intervalMs, windowSize, reads, minRms, minHz, maxHz])
  return notes
}

export interface LiveNoteLaneProps {
  /** Oldest first, as `useLivePitch` answers them. */
  notes: readonly Pick<LiveNote, "name">[]
  /** Seconds sung so far, shown as `0:12`. */
  seconds?: number
  /** Default `REC`. */
  label?: string
}

export function LiveNoteLane({ notes, seconds, label = "REC" }: LiveNoteLaneProps) {
  const last = notes.length - 1
  return (
    <div className="sbll" role="status" aria-live="polite" aria-label={notes.length ? `heard ${notes.map((n) => n.name).join(" ")}` : "listening"}>
      <span className="sbll-rec">
        <span className="sbll-dot" aria-hidden="true" />
        {label}
      </span>
      <div className="sbll-notes">
        {notes.length === 0 ? (
          <span className="sbll-listening">Listening…</span>
        ) : (
          notes.map((note, i) => (
            <span
              key={`${i}-${note.name}`}
              className={i === last ? "sbll-note sbll-newest" : "sbll-note"}
              style={{ opacity: 0.3 + (i / Math.max(1, last)) * 0.7 }}
            >
              {note.name}
            </span>
          ))
        )}
      </div>
      {seconds !== undefined ? <span className="sbll-meter">{clockOf(seconds)}</span> : null}
    </div>
  )
}
