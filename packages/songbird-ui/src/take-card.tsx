/**
 * A Songbird take as a card: its names and key, its piano roll, playback of
 * the transcription and of the voice, where the take stands, the singer's
 * written note, and the host's actions (keep, sing again, add to composition).
 *
 * From gmtermux `web/lib/songbird-take-card.js` (#52, #53). Playback is Web
 * Audio triangle tones for the notes and an `<audio>` for the voice; neither
 * is created until a person presses play.
 */

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"

import type { SongbirdTake } from "@miadi/songbird"

import { PianoRoll } from "./piano-roll.js"

export interface TakeCardAction {
  label: ReactNode
  /** Becomes the class `sbtc-<kind>`. Default `plain`. */
  kind?: string
  onClick: (context: { note: string }) => void
  disabled?: boolean
  /** Set when the action opens part of the card (a plan before a discard): `aria-expanded`. */
  expanded?: boolean
}

export interface SongbirdTakeCardProps {
  take: Pick<SongbirdTake, "voice" | "mid" | "notes" | "key" | "noteCount" | "seconds" | "attachedTo"> &
    Partial<Pick<SongbirdTake, "rawNotes" | "keyConfidence">>
  bpm?: number
  aligned?: boolean
  actions?: TakeCardAction[]
  /** Show the field for the singer's written note. */
  noteField?: boolean
  /** Where the voice plays from. Default `/audio/<voice>`. */
  voiceUrl?: string
  /** The written note, as it is typed. */
  onNoteChange?: (note: string) => void
  /** Web Audio, injectable for a host or a test. Default the browser's. */
  createAudioContext?: () => AudioContext
  /** A host's unfold, drawn at the card's foot inside its border, which turns to the accent: a discard's plan and its confirm. */
  unfold?: ReactNode
}

type AudioContextCtor = new () => AudioContext

function defaultAudioContext(): AudioContext {
  const win = globalThis as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor }
  const Ctor = win.AudioContext ?? win.webkitAudioContext
  if (!Ctor) throw new Error("Web Audio is not available here")
  return new Ctor()
}

/** `75.4` → `1:15`. */
export function clockOf(seconds: number): string {
  const s = Math.max(0, Math.floor(Number(seconds) || 0))
  return `${Math.floor(s / 60)}:${s % 60 < 10 ? "0" : ""}${s % 60}`
}

/** Where a take stands, in a sentence; empty for a take with nothing kept. */
export function placementOf(take: Pick<SongbirdTake, "attachedTo" | "mid" | "voice">): string {
  if (take.attachedTo) return `In recordings, and attached to “${take.attachedTo}”`
  if (take.mid) return "In recordings — not attached to any composition yet"
  if (take.voice) return "The voice is kept. The transcription is not."
  return ""
}

const hzOf = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12)

export function SongbirdTakeCard({ take, bpm, aligned, actions = [], noteField, voiceUrl, onNoteChange, createAudioContext, unfold }: SongbirdTakeCardProps) {
  const [playing, setPlaying] = useState<"take" | "voice" | null>(null)
  const [playhead, setPlayhead] = useState<number | null>(null)
  const [note, setNote] = useState("")
  const ctxRef = useRef<AudioContext | null>(null)
  const nodesRef = useRef<OscillatorNode[]>([])
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const rafRef = useRef<number | null>(null)
  const notes = Array.isArray(take.notes) ? take.notes : []

  const stopPlayback = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
    if (timerRef.current !== null) clearTimeout(timerRef.current)
    timerRef.current = null
    for (const node of nodesRef.current) {
      try {
        node.stop()
      } catch {
        // already stopped
      }
    }
    nodesRef.current = []
    audioRef.current?.pause()
    audioRef.current = null
    setPlaying(null)
    setPlayhead(null)
  }, [])

  useEffect(
    () => () => {
      stopPlayback()
      const ctx = ctxRef.current
      ctxRef.current = null
      if (ctx) void ctx.close().catch(() => {})
    },
    [stopPlayback],
  )

  const ensureCtx = () => {
    if (!ctxRef.current) ctxRef.current = (createAudioContext ?? defaultAudioContext)()
    if (ctxRef.current.state === "suspended") void ctxRef.current.resume()
    return ctxRef.current
  }

  const tone = (ctx: AudioContext, midi: number, start: number, end: number) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = "triangle"
    osc.frequency.value = hzOf(midi)
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(0.22, start + 0.012)
    gain.gain.setValueAtTime(0.22, Math.max(start + 0.012, end - 0.05))
    gain.gain.linearRampToValueAtTime(0, end)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(start)
    osc.stop(end + 0.05)
    return osc
  }

  const ridePlayhead = (total: number) => {
    const started = performance.now()
    const step = () => {
      const t = (performance.now() - started) / 1000
      if (t >= total) {
        setPlayhead(null)
        rafRef.current = null
        return
      }
      setPlayhead(t)
      rafRef.current = requestAnimationFrame(step)
    }
    rafRef.current = requestAnimationFrame(step)
  }

  const playTake = () => {
    if (playing) return stopPlayback()
    let ctx: AudioContext
    try {
      ctx = ensureCtx()
    } catch {
      return
    }
    const t0 = ctx.currentTime + 0.08
    let last = 0
    for (const n of notes) {
      const midi = Math.round(Number(n.midi))
      if (!Number.isFinite(midi)) continue
      const start = Math.max(0, Number(n.start) || 0)
      const end = start + Math.max(0.06, Number(n.duration) || 0)
      nodesRef.current.push(tone(ctx, midi, t0 + start, t0 + end))
      if (end > last) last = end
    }
    setPlaying("take")
    ridePlayhead(last)
    timerRef.current = setTimeout(stopPlayback, (last + 0.3) * 1000)
  }

  const playVoice = () => {
    if (playing) return stopPlayback()
    const audio = new Audio(voiceUrl ?? `/audio/${encodeURIComponent(take.voice)}`)
    audioRef.current = audio
    setPlaying("voice")
    audio.addEventListener("ended", stopPlayback)
    audio
      .play()
      .then(() => ridePlayhead(take.seconds || 0))
      .catch(stopPlayback)
  }

  const audition = (midi: number) => {
    try {
      const ctx = ensureCtx()
      const t0 = ctx.currentTime + 0.02
      tone(ctx, midi, t0, t0 + 0.5)
    } catch {
      // no Web Audio here: the roll still reads
    }
  }

  const meta = [`${take.noteCount} notes`, clockOf(take.seconds || 0)]
  if (aligned && (bpm ?? 0) > 0) meta.push(`aligned to ${bpm} BPM`)
  const placement = placementOf(take)

  return (
    <div className={unfold ? "sbtc sbtc-unfolded" : "sbtc"}>
      <div className="sbtc-head">
        <span className="sbtc-title">{take.mid ? `${take.mid}  +  ${take.voice}` : take.voice}</span>
        {take.key ? <span className="sbtc-key">{take.key + (take.keyConfidence ? ` · ${take.keyConfidence}%` : "")}</span> : null}
      </div>
      <div className="sbtc-meta">{meta.join(" · ")}</div>
      {notes.length ? (
        <PianoRoll
          notes={notes}
          {...(take.rawNotes ? { rawNotes: take.rawNotes } : {})}
          {...(bpm ? { bpm } : {})}
          aligned={!!aligned}
          playhead={playhead}
          onNote={(block) => audition(block.midi)}
        />
      ) : null}
      <div className="sbtc-actions">
        {notes.length ? (
          <button type="button" className={`sbtc-btn sbtc-play${playing === "take" ? " playing" : ""}`} onClick={playTake}>
            {playing === "take" ? "■ Stop the take" : "\u25B6\uFE0E Play take"}
          </button>
        ) : null}
        {take.voice ? (
          <button type="button" className={`sbtc-btn sbtc-voice${playing === "voice" ? " playing" : ""}`} onClick={playVoice}>
            {playing === "voice" ? "■ Stop the voice" : "♫ Voice"}
          </button>
        ) : null}
        <span className="sbtc-spacer" />
        {actions.map((action, i) => (
          <button
            key={i}
            type="button"
            className={`sbtc-btn sbtc-${action.kind || "plain"}`}
            {...(action.expanded === undefined ? {} : { "aria-expanded": action.expanded })}
            disabled={action.disabled}
            onClick={() => action.onClick({ note: note.trim() })}
          >
            {action.label}
          </button>
        ))}
      </div>
      {placement ? <div className="sbtc-placement">{placement}</div> : null}
      {noteField ? (
        <input
          className="sbtc-note"
          type="text"
          maxLength={120}
          placeholder="Add a note to this take — how it felt, what to try next…"
          value={note}
          onChange={(event) => {
            setNote(event.target.value)
            onNoteChange?.(event.target.value.trim())
          }}
        />
      ) : null}
      {unfold ? <div className="sbtc-unfold">{unfold}</div> : null}
    </div>
  )
}
